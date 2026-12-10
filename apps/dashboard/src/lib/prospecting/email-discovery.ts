import { inflateSync } from "node:zlib";
import { findEmails } from "./extract";
import { decodeEntities, politeFetch } from "./http";

/**
 * Descubrimiento de correo para prospectos ya recolectados.
 *
 * El colector no publica correo en la mayoría de las fuentes (`adv` sólo trae
 * razón social y domicilio; `formd` sólo emisor y personas relacionadas). Este
 * módulo **busca** el correo en tres lugares y guarda de dónde salió. Tres
 * reglas que no se negocian:
 *
 *  1. **Sólo correos literales en la fuente.** Nunca se construye
 *     `nombre@dominio` por patrón: un correo inventado no es un dato, es una
 *     forma de quemar el dominio.
 *  2. **Procedencia explícita.** Cada hallazgo lleva `emailSource`
 *     (`adv_2a` | `contact_page` | `form_d`) y `emailFoundAt` (la URL exacta).
 *     Lo que no se encontró no se escribe: queda el intento con su motivo.
 *  3. **Fail-closed en atribución.** Un correo de otra empresa no es el correo
 *     del prospecto. Si no se puede validar el dominio, no se usa.
 *
 * Estrategias:
 *  - `adv_2a`: el reporte PDF del Form ADV en adviserinfo
 *    (`/reports/ADV/<CRD>/PDF/<CRD>.pdf`, patrón verificado con CRD reales).
 *  - `contact_page`: `/contact`, `/contacto`, `/about`, `/team` del dominio del
 *    despacho, respetando robots.txt y el límite de 1 req/s de `politeFetch`.
 *  - `form_d`: el filing de EDGAR del emisor (personas relacionadas).
 */

export const EMAIL_SOURCES = ["adv_2a", "contact_page", "form_d"] as const;
export type EmailSource = (typeof EMAIL_SOURCES)[number];

/** Patrón verificado: 200 `application/octet-stream` con el ADV completo. */
const ADV_REPORT_BASE = "https://reports.adviserinfo.sec.gov/reports/ADV";

/** Rutas de contacto que se prueban, en orden. */
export const CONTACT_PATHS = ["/contact", "/contacto", "/about", "/team"] as const;

const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_FILING_BYTES = 4 * 1024 * 1024;

/**
 * Dominios que **nunca** son el sitio del despacho: registros públicos, redes y
 * buscadores. Un correo de estos no pertenece al prospecto.
 */
const NOT_FIRM_DOMAINS = [
  "sec.gov",
  "edgar.sec.gov",
  "adviserinfo.sec.gov",
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "tiktok.com",
  "google.com",
  "bing.com",
  "wikipedia.org",
  "bloomberg.com",
];

// ─── utilidades puras ────────────────────────────────────────────────────────

/** Dominio registrable (aproximación por dos etiquetas, sin lista pública). */
export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const parts = clean.split(".").filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join(".") : clean;
}

export function isHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    // `new URL("https://x.com").toString()` añade la barra final. Para guardar y
    // comparar la misma forma, la raíz se normaliza sin barra.
    const normalized = parsed.toString();
    return parsed.pathname === "/" && !parsed.search && !parsed.hash
      ? normalized.replace(/\/$/, "")
      : normalized;
  } catch {
    return null;
  }
}

/** Host del sitio propio del despacho, o `null` si no hay uno verificable. */
export function firmDomainOf(url: string | null | undefined): string | null {
  const normalized = isHttpUrl(url);
  if (!normalized) return null;
  try {
    const domain = registrableDomain(new URL(normalized).hostname);
    if (!domain.includes(".")) return null;
    if (NOT_FIRM_DOMAINS.includes(domain)) return null;
    return domain;
  } catch {
    return null;
  }
}

/** `true` si el buzón pertenece al dominio del despacho (o a un subdominio). */
export function mailboxMatchesDomain(email: string, domain: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  const host = email.slice(at + 1).toLowerCase();
  const base = domain.toLowerCase();
  return host === base || host.endsWith(`.${base}`);
}

export function isUsableEmailDomain(email: string): boolean {
  const host = email.split("@")[1] ?? "";
  return firmDomainOf(`https://${host}`) !== null;
}

/** URL del reporte ADV para un CRD numérico. */
export function advReportUrl(crd: string | null | undefined): string | null {
  const clean = (crd ?? "").trim();
  if (!/^\d{1,7}$/.test(clean)) return null;
  return `${ADV_REPORT_BASE}/${clean}/PDF/${clean}.pdf`;
}

/**
 * CRD del prospecto: del `raw` si la fila lo guardó, o de la URL del registro
 * (`/firm/summary/<CRD>`), que es la que escribe la fuente `adv`.
 */
export function crdFromProspect(input: {
  sourceUrl: string;
  raw?: Record<string, unknown> | null;
}): string | null {
  const rawCrd = input.raw?.crd;
  if (typeof rawCrd === "string" && /^\d{1,7}$/.test(rawCrd.trim())) return rawCrd.trim();
  const fromUrl = /\/(?:firm\/summary|firm|organization)\/(\d{1,7})/i.exec(input.sourceUrl)
    ?? /[?&](?:crd|firmCrd)=(\d{1,7})/i.exec(input.sourceUrl);
  const crd = fromUrl?.[1];
  return crd && /^\d{1,7}$/.test(crd) ? crd : null;
}

/** Deshace los escapes de una cadena literal PDF (`\(`, `\ddd`, `\\`). */
function unescapePdfString(value: string): string {
  return value.replace(/\\(?:([nrtbf()\\])|([0-7]{1,3}))/g, (_match, simple: string, octal: string) => {
    if (octal) return String.fromCharCode(Number.parseInt(octal, 8));
    switch (simple) {
      case "n":
        return "\n";
      case "r":
        return "";
      case "t":
        return "\t";
      case "b":
      case "f":
        return "";
      default:
        return simple ?? "";
    }
  });
}

/** Texto visible de un content stream PDF (operadores `Tj`/`TJ`). */
function pdfContentText(content: string): string {
  const pieces: string[] = [];
  const re = /\(((?:\\.|[^()\\])*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    const text = unescapePdfString(match[1] ?? "");
    if (text.trim()) pieces.push(text);
  }
  return pieces.join("\n");
}

/**
 * Texto del PDF sin dependencias: se inflan los streams FlateDecode y se leen
 * las cadenas literales. Es suficiente para buscar correos y URLs en los
 * reportes del ADV (generados por ExpertPdf, texto plano dentro de los streams).
 */
export function extractPdfText(pdf: Buffer): string {
  const latin = pdf.toString("latin1");
  const chunks: string[] = [];
  const re = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(latin)) !== null) {
    const start = match.index + match[0].length;
    const end = latin.indexOf("endstream", start);
    if (end < 0) break;
    const payload = Buffer.from(latin.slice(start, end), "latin1");
    let content: string | null = null;
    try {
      content = inflateSync(payload).toString("latin1");
    } catch {
      // Stream ya plano (sin FlateDecode) o binario (fuente/imagen): se ignora.
      const plain = payload.toString("latin1");
      content = /Tj|TJ/.test(plain) ? plain : null;
    }
    if (!content) continue;
    chunks.push(pdfContentText(content));
  }
  return chunks.join("\n");
}

/**
 * Sitio web del despacho publicado en el propio ADV (Sección 1.I / Schedule D).
 * Se descartan redes sociales: un `linkedin.com/in/...` no es el sitio.
 */
export function firmWebsiteFromAdv(text: string): string | null {
  const marker = text.indexOf("SECTION 1.I");
  const section = marker >= 0 ? text.slice(marker) : text;
  const urls = [...section.matchAll(/(?:https?:\/\/|www\.)[A-Za-z0-9./_%+-]+/g)].map((hit) => hit[0]);
  for (const raw of urls) {
    const candidate = raw.startsWith("www.") ? `https://${raw}` : raw;
    const normalized = isHttpUrl(candidate);
    if (!normalized) continue;
    if (firmDomainOf(normalized)) return normalized.replace(/[.,;:]+$/, "");
  }
  return null;
}

/**
 * Buzones de función. Ante varios correos del mismo dominio se prefiere el de
 * la oficina (`info@`) antes que el de una persona concreta: el prospecto es la
 * empresa, y elegir «el primer socio del equipo» sería una atribución inventada.
 */
const ROLE_MAILBOX = /^(info|informes|contact|contacto|hello|hola|team|equipo|admin|administracion|office|oficina|inquir|enquir|sales|ventas|clientes|support|soporte|mail|general|reception|recepcion)/i;

export function isRoleMailbox(email: string): boolean {
  return ROLE_MAILBOX.test(email.split("@")[0] ?? "");
}

/** Correo preferente de una lista, validado contra el dominio del despacho. */
export function pickFirmEmail(
  emails: string[],
  firmDomain: string | null,
  options: { roleOnly?: boolean } = {},
): string | null {
  const usable = emails
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.includes("@") && isUsableEmailDomain(email));
  // Con dominio conocido el correo debe ser del despacho: un proveedor, una
  // agencia o un bufete en la misma página no es el correo del prospecto.
  const onDomain = firmDomain ? usable.filter((email) => mailboxMatchesDomain(email, firmDomain)) : usable;
  const role = onDomain.find((email) => isRoleMailbox(email));
  if (role) return role;
  if (options.roleOnly) return null;
  return onDomain[0] ?? null;
}

/** Correos publicados como `mailto:` (el sitio dice «escríbenos aquí»). */
export function mailtoEmails(html: string): string[] {
  const found = new Set<string>();
  for (const hit of html.matchAll(/mailto:([^"'>\s?]+)/gi)) {
    const raw = hit[1] ?? "";
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    for (const email of findEmails(decoded)) found.add(email);
  }
  return [...found];
}

/** Correos de una página HTML: primero `mailto:`, después el texto visible. */
export function emailsFromHtml(html: string): string[] {
  const found = new Set<string>(mailtoEmails(html));

  const visible = decodeEntities(html.replace(/<script[\s\S]*?<\/script>/gi, " "));
  for (const email of findEmails(visible)) found.add(email);

  return [...found];
}

/** URLs de contacto de un sitio, en orden de preferencia. */
export function contactPageUrls(website: string): string[] {
  const normalized = isHttpUrl(website);
  if (!normalized) return [];
  const origin = new URL(normalized).origin;
  return CONTACT_PATHS.map((path) => `${origin}${path}`);
}

/**
 * Enlaces de contacto del propio sitio.
 *
 * Las rutas fijas (`/contact`, `/contacto`, `/about`, `/team`) no siempre
 * existen: hay despachos con `/contact-us` y `/our-team`. Cuando las cuatro dan
 * 404, se leen los enlaces de la portada y se siguen los que **son** de
 * contacto, siempre del mismo dominio y sin salir de él.
 */
export function contactLinksFromHtml(html: string, baseUrl: string): string[] {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return [];
  }
  const pattern = /(contact|contacto|contact-us|about|about-us|nosotros|quienes-somos|team|equipo|our-team|leadership)/i;
  const found: string[] = [];
  for (const hit of html.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)) {
    const href = (hit[1] ?? "").trim();
    if (!href || href.startsWith("mailto:") || href.startsWith("tel:")) continue;
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (url.origin !== base.origin) continue;
    if (!pattern.test(url.pathname)) continue;
    const normalized = `${url.origin}${url.pathname}`;
    if (!found.includes(normalized)) found.push(normalized);
    if (found.length >= 3) break;
  }
  return found;
}

/**
 * Dominio propio del prospecto.
 *
 * `raw.website` (publicado por la fuente, p. ej. el ADV) es la vía buena. La
 * `source_url` sólo sirve cuando **es el sitio de la empresa** (`corporate`,
 * `search`): en `adv`/`formd`/`sec`/`directory` apunta al registro, al filing o
 * a la agenda del evento, y tomar su dominio atribuiría a la persona un correo
 * que no es suyo.
 */
export function companyWebsite(input: {
  sourceType: string;
  sourceUrl: string;
  raw?: Record<string, unknown> | null;
}): string | null {
  const fromRaw = isHttpUrl(input.raw?.website);
  if (fromRaw && firmDomainOf(fromRaw)) return fromRaw;

  const ownSiteTypes = new Set(["corporate"]);
  if (!ownSiteTypes.has(input.sourceType)) return null;
  const fromSource = isHttpUrl(input.sourceUrl);
  if (fromSource && firmDomainOf(fromSource)) return fromSource;
  return null;
}

// ─── intentos ────────────────────────────────────────────────────────────────

export type AttemptStatus = "found" | "none" | "error" | "skipped";

export interface DiscoveryAttempt {
  strategy: EmailSource;
  /** URL o CRD sobre el que se intentó. */
  target: string;
  status: AttemptStatus;
  /** Correo aceptado, si lo hubo. */
  email: string | null;
  /** Motivo legible, incluido por qué se descartaron candidatos. */
  detail: string;
  ms: number;
  /** Sitio del despacho descubierto de paso (sólo `adv_2a`). */
  website?: string | null;
}

export interface DiscoveryResult {
  email: string | null;
  emailSource: EmailSource | null;
  /** URL exacta donde apareció el correo. */
  emailFoundAt: string | null;
  /** Sitio propio verificado, para guardarlo en `raw.website`. */
  website: string | null;
  attempts: DiscoveryAttempt[];
}

function attempt(
  strategy: EmailSource,
  target: string,
  status: AttemptStatus,
  detail: string,
  started: number,
  extra: { email?: string | null; website?: string | null } = {},
): DiscoveryAttempt {
  return {
    strategy,
    target,
    status,
    email: extra.email ?? null,
    detail,
    ms: Date.now() - started,
    ...(extra.website !== undefined ? { website: extra.website } : {}),
  };
}

/** Form ADV: correos y sitio del despacho en el reporte oficial en PDF. */
export async function discoverAdvEmail(input: {
  sourceUrl: string;
  raw?: Record<string, unknown> | null;
}): Promise<DiscoveryAttempt> {
  const started = Date.now();
  const crd = crdFromProspect(input);
  if (!crd) {
    return attempt("adv_2a", input.sourceUrl, "skipped", "sin CRD numérico en la fuente", started);
  }
  const url = advReportUrl(crd);
  if (!url) return attempt("adv_2a", input.sourceUrl, "skipped", "CRD inválido", started);

  let response: Response;
  try {
    // El reporte ADV es un documento publicado para consulta, igual que el feed
    // diario que ya consume la fuente `adv`: no se crawlea el sitio, se baja el
    // PDF que la SEC sirve con esa URL.
    response = await politeFetch(url, {
      skipRobots: true,
      accept: "application/pdf,application/octet-stream;q=0.9,*/*;q=0.5",
      timeoutMs: 25_000,
      maxSizeBytes: MAX_PDF_BYTES,
    });
  } catch (error) {
    return attempt("adv_2a", url, "error", `descarga falló: ${(error as Error).message}`, started);
  }
  if (!response.ok) {
    return attempt("adv_2a", url, "error", `HTTP ${response.status}`, started);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) return attempt("adv_2a", url, "error", "PDF vacío", started);
  if (!buffer.subarray(0, 4).toString("latin1").startsWith("%PDF")) {
    return attempt("adv_2a", url, "error", "la respuesta no es un PDF", started);
  }

  const text = extractPdfText(buffer);
  if (!text.trim()) {
    return attempt("adv_2a", url, "error", "PDF sin texto extraíble", started);
  }

  const website = firmWebsiteFromAdv(text);
  const firmDomain = website ? firmDomainOf(website) : null;
  const candidates = findEmails(text);
  const email = pickFirmEmail(candidates, firmDomain);

  const discarded = candidates.filter((candidate) => candidate !== email);
  const detail = email
    ? [
        `correo literal en el ADV${firmDomain ? ` (dominio ${firmDomain})` : ""}`,
        discarded.length ? `descartados: ${discarded.slice(0, 3).join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : [
        candidates.length ? "sin correo del despacho en el ADV" : "el ADV no publica correo",
        website ? `sitio declarado: ${website}` : "",
        discarded.length ? `descartados: ${discarded.slice(0, 3).join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

  return attempt("adv_2a", url, email ? "found" : "none", detail, started, { email, website });
}

/** Página de contacto del sitio del despacho. */
export async function discoverContactPageEmail(input: {
  website: string | null;
}): Promise<DiscoveryAttempt> {
  const started = Date.now();
  const website = isHttpUrl(input.website);
  const domain = website ? firmDomainOf(website) : null;
  if (!website || !domain) {
    return attempt(
      "contact_page",
      input.website ?? "",
      "skipped",
      "sin sitio propio del despacho (ni raw.website ni source_url corporativo)",
      started,
    );
  }

  const notes: string[] = [];

  /** Descarga una página del sitio y devuelve su HTML y la URL final. */
  const fetchPage = async (
    url: string,
  ): Promise<{ html: string; url: string } | { error: string }> => {
    try {
      // robots.txt se respeta aquí (es crawling de página) y `politeFetch`
      // mantiene 1 req/s por host.
      const response = await politeFetch(url, {
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        timeoutMs: 15_000,
        maxSizeBytes: MAX_HTML_BYTES,
      });
      if (!response.ok) return { error: `HTTP ${response.status}` };
      // Tras un redirect, la URL final manda: el ADV suele listar el dominio
      // viejo de un despacho que ya migró (fsmwealthadvisors.com →
      // journey-wealth.com) y validar contra el viejo descartaría sus correos.
      return { html: await response.text(), url: response.url || url };
    } catch (error) {
      const name = (error as Error).name;
      return {
        error:
          name === "RobotsBlockedError"
            ? "robots.txt lo prohíbe o no se puede verificar"
            : (error as Error).message,
      };
    }
  };

  const tryPage = async (url: string): Promise<DiscoveryAttempt | null> => {
    const page = await fetchPage(url);
    if ("error" in page) {
      notes.push(`${url} → ${page.error}`);
      return null;
    }
    // El dominio del despacho es el de la página servida, no el de la URL pedida.
    const pageDomain = firmDomainOf(page.url) ?? domain;
    const candidates = emailsFromHtml(page.html);
    const email = pickFirmEmail(candidates, pageDomain);
    if (email) {
      const discarded = candidates.filter(
        (candidate) => candidate !== email && !mailboxMatchesDomain(candidate, pageDomain),
      );
      return attempt(
        "contact_page",
        page.url,
        "found",
        `correo en la página de contacto${discarded.length ? ` · descartados de otro dominio: ${discarded.slice(0, 3).join(", ")}` : ""}`,
        started,
        { email },
      );
    }
    notes.push(
      candidates.length
        ? `${url} → ${candidates.length} correo(s) sin dominio ${pageDomain}`
        : `${url} → sin correo`,
    );
    return null;
  };

  for (const url of contactPageUrls(website)) {
    const found = await tryPage(url);
    if (found) return found;
  }

  // Las rutas fijas no existen en todos los sitios: se leen los enlaces de la
  // portada (mismo dominio) y se siguen los de contacto. Sólo si aún no hay
  // correo; nunca se sale del dominio del despacho.
  const home = await fetchPage(new URL(website).origin);
  if ("html" in home) {
    const homeDomain = firmDomainOf(home.url) ?? domain;
    const homeCandidates = emailsFromHtml(home.html);
    // En la portada no se toma el correo de cualquier persona del equipo: vale
    // un buzón de función o una dirección publicada como `mailto:` (es la forma
    // en que el sitio dice «escríbenos aquí»). Un sitio de una sola página
    // publica su contacto así, sin `/contact` que visitar.
    const homeEmail =
      pickFirmEmail(homeCandidates, homeDomain, { roleOnly: true }) ??
      pickFirmEmail(mailtoEmails(home.html), homeDomain) ??
      null;
    if (homeEmail) {
      return attempt(
        "contact_page",
        home.url,
        "found",
        "buzón de contacto publicado en la portada",
        started,
        { email: homeEmail },
      );
    }
    for (const link of contactLinksFromHtml(home.html, home.url)) {
      if (contactPageUrls(website).includes(link)) continue;
      const found = await tryPage(link);
      if (found) return found;
    }
  } else {
    notes.push(`${new URL(website).origin} → ${home.error}`);
  }

  return attempt("contact_page", website, "none", notes.join(" · ").slice(0, 400), started);
}

/** Form D: correos que el propio filing publique (personas relacionadas). */
export async function discoverFormDEmail(input: { sourceUrl: string }): Promise<DiscoveryAttempt> {
  const started = Date.now();
  const url = isHttpUrl(input.sourceUrl);
  if (!url) return attempt("form_d", input.sourceUrl, "skipped", "source_url inválida", started);

  let response: Response;
  try {
    response = await politeFetch(url, {
      accept: "application/xml,text/xml,text/plain,text/html;q=0.9,*/*;q=0.5",
      timeoutMs: 20_000,
      maxSizeBytes: MAX_FILING_BYTES,
    });
  } catch (error) {
    return attempt("form_d", url, "error", `descarga falló: ${(error as Error).message}`, started);
  }
  if (!response.ok) return attempt("form_d", url, "error", `HTTP ${response.status}`, started);

  const body = await response.text();
  if (!body.trim()) return attempt("form_d", url, "error", "filing vacío", started);

  const emails = findEmails(body);
  if (emails.length === 0) {
    return attempt(
      "form_d",
      url,
      "none",
      "el Form D no publica correo (emisor y personas relacionadas van sin email)",
      started,
    );
  }

  // Se prefiere el correo que esté dentro de un bloque de persona relacionada:
  // es el contacto del filing, no un buzón de soporte del despacho de abogados.
  const personBlock = /<relatedPersonInfo>([\s\S]*?)<\/relatedPersonInfo>/gi;
  let inRelatedPerson: string | null = null;
  for (const block of body.matchAll(personBlock)) {
    const blockEmails = findEmails(block[1] ?? "");
    const usable = blockEmails.find((email) => isUsableEmailDomain(email));
    if (usable) {
      inRelatedPerson = usable;
      break;
    }
  }
  const email = inRelatedPerson ?? emails.find((candidate) => isUsableEmailDomain(candidate)) ?? null;
  if (!email) {
    return attempt("form_d", url, "none", "correos del filing descartados (genéricos o de ejemplo)", started);
  }

  return attempt(
    "form_d",
    url,
    "found",
    inRelatedPerson ? "correo de una persona relacionada en el Form D" : "correo literal en el filing",
    started,
    { email },
  );
}

// ─── orquestador ─────────────────────────────────────────────────────────────

export interface DiscoverTarget {
  company: string | null;
  personName?: string | null;
  sourceType: string;
  sourceUrl: string;
  raw?: Record<string, unknown> | null;
}

/**
 * Busca el correo de un prospecto en las tres vías, en orden de calidad:
 * registro federal → sitio del despacho → filing del emisor. Se detiene en el
 * primer hallazgo verificable; todos los intentos quedan registrados con su
 * motivo para que el operador vea qué se probó y qué no.
 */
export async function discoverEmail(target: DiscoverTarget): Promise<DiscoveryResult> {
  const attempts: DiscoveryAttempt[] = [];
  let website = companyWebsite(target);
  const result = (found: { email: string; source: EmailSource; at: string } | null): DiscoveryResult => ({
    email: found?.email ?? null,
    emailSource: found?.source ?? null,
    emailFoundAt: found?.at ?? null,
    website,
    attempts,
  });

  if (target.sourceType === "adv" || crdFromProspect(target)) {
    const adv = await discoverAdvEmail({ sourceUrl: target.sourceUrl, raw: target.raw });
    attempts.push(adv);
    if (adv.email) {
      if (adv.website && !website) website = adv.website;
      return result({ email: adv.email, source: "adv_2a", at: adv.target });
    }
    if (adv.website && !website) website = adv.website;
  }

  if (website) {
    const contact = await discoverContactPageEmail({ website });
    attempts.push(contact);
    if (contact.email) return result({ email: contact.email, source: "contact_page", at: contact.target });
  } else {
    attempts.push(
      attempt(
        "contact_page",
        target.sourceUrl,
        "skipped",
        "sin dominio propio: la fuente apunta al registro/evento, no al despacho",
        Date.now(),
      ),
    );
  }

  if (target.sourceType === "formd") {
    const formd = await discoverFormDEmail({ sourceUrl: target.sourceUrl });
    attempts.push(formd);
    if (formd.email) return result({ email: formd.email, source: "form_d", at: formd.target });
  }

  return result(null);
}
