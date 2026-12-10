import { gunzipSync } from "node:zlib";
import { advDoor } from "../doors";
import { politeFetch } from "../http";
import { matchesRelevanceTerms, relevanceTerms } from "../spec";
import type { JobSpec, RawCandidate, SourceResult } from "../types";

/**
 * Fuente `adv` — Form ADV (registro de asesores de inversión de la SEC).
 *
 * Datos verificados (dic. 2026, sec.gov / adviserinfo.sec.gov):
 *  - Feed diario oficial en XML comprimido (7 MB gz → 79 MB de XML):
 *      https://reports.adviserinfo.sec.gov/reports/CompilationReports/IA_FIRM_SEC_Feed_MM_DD_YYYY.xml.gz
 *    Raíz `<IAPDFirmSECReport GenOn="YYYY-MM-DD">`, un nodo `<Firm>` por asesor:
 *      <Info SECRgnCD="CHRO" FirmCrdNb="312360" SECNb="802-120553" BusNm="MK CAPITAL" LegalNm="MK CAPITAL COMPANY"/>
 *      <MainAddr Strt1="…" City="NORTHFIELD" State="IL" Cntry="United States" PostlCd="60062" PhNb="…"/>
 *      <Rgstn FirmType="ERA" St="ACTIVE" Dt="2021-02-16"/>
 *      <Filing Dt="2026-03-04" FormVrsn="10/2021"/>
 *    El documento declara `encoding="ISO-8859-1"`: se decodifica en latin1, no utf8.
 *  - Planillas mensuales en CSV dentro de ZIP (~5 MB):
 *      https://www.sec.gov/files/investment/data/other/information-about-registered-investment-advisers-exempt-reporting-advisers/iaMMDDYY.zip
 *    Encabezado real comprobado: "SEC Region", "Organization CRD#", "SEC#",
 *    "Firm Type", "Primary Business Name", "Legal Name", "Main Office City",
 *    "Main Office State", "Main Office Country", "SEC Current Status",
 *    "Latest ADV Filing Date", "Form Version", "Website Address",
 *    "Main Office Telephone Number". No incluye correo ni personas físicas.
 *
 * Formatos soportados sin dependencias: **XML (gz o plano), CSV y JSON**. Un
 * ZIP no se descomprime aquí; en ese caso se devuelve un warning explícito.
 * Nunca se inventan filas, personas ni correos: lo que no venga escrito en el
 * feed queda en `null`.
 */

/** Tope de firmas/filas examinadas por corrida (el `limit` del runner manda). */
const MAX_SCAN = 4_000;
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_INFLATED_BYTES = 512 * 1024 * 1024;
const ADVISER_PROFILE_URL = "https://adviserinfo.sec.gov/firm/summary";

/** Alias de columna (ya normalizados: minúsculas y sólo alfanumérico). */
const COLUMN_ALIASES = {
  company: [
    "primarybusinessname",
    "businessname",
    "busnm",
    "legalname",
    "firmname",
    "organizationname",
    "companyname",
    "name",
  ],
  legalName: ["legalname", "legalnm"],
  crd: ["organizationcrd", "organizationcrdnumber", "firmcrdnb", "crdnumber", "crd"],
  secNumber: ["sec", "secnumber", "secnb"],
  personName: [
    "personname",
    "individualname",
    "contactname",
    "controlperson",
    "controllingperson",
    "representative",
    "advisername",
  ],
  role: ["role", "title", "position", "jobtitle", "cargo"],
  website: ["websiteaddress", "website", "webaddr", "webaddress", "url"],
  publishedAt: ["latestadvfilingdate", "latestfilingdate", "filingdate", "advfilingdate", "date"],
  city: ["mainofficecity", "city"],
  state: ["mainofficestate", "state"],
  country: ["mainofficecountry", "country"],
  firmType: ["firmtype", "rgstnfirmtype", "registrationfirmtype"],
  status: ["seccurrentstatus", "status", "rgstnst"],
  phone: ["mainofficetelephonenumber", "telephonenumber", "phonenumber", "phnb"],
} as const;

interface FeedTable {
  headers: string[];
  rows: string[][];
}

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

// ─── formato y decodificación ─────────────────────────────────────────────────

function isGzip(buffer: Buffer): boolean {
  return buffer.length > 1 && buffer[0] === 0x1f && buffer[1] === 0x8b;
}

function isZip(buffer: Buffer): boolean {
  return buffer.length > 1 && buffer[0] === 0x50 && buffer[1] === 0x4b;
}

/**
 * El XML de la SEC declara ISO-8859-1; el CSV y el JSON que publica el operador
 * son utf8. Se decide por la declaración del propio documento.
 */
function decodePayload(buffer: Buffer): string {
  const head = buffer.subarray(0, 200).toString("latin1");
  const latin1 = /encoding\s*=\s*["'](iso-8859-1|latin-?1)["']/i.test(head);
  return buffer.toString(latin1 ? "latin1" : "utf8").replace(/^\uFEFF/, "");
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

// ─── CSV / JSON ───────────────────────────────────────────────────────────────

/** Parser CSV mínimo (comillas dobles, comas y saltos dentro de comillas). */
function parseCsv(text: string, maxRows: number): FeedTable {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\r") continue;
    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (rows.length >= maxRows) break;
      continue;
    }
    field += char;
  }
  if (rows.length < maxRows && (field.length > 0 || row.length > 0)) {
    row.push(field);
    rows.push(row);
  }

  const [headerRow, ...bodyRows] = rows;
  if (!headerRow) return { headers: [], rows: [] };
  return {
    headers: headerRow.map((header) => normalizeKey(header)),
    rows: bodyRows,
  };
}

function asJsonArray(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["items", "data", "results", "firms", "records", "rows", "advisers"]) {
      const candidate = record[key];
      if (Array.isArray(candidate)) return candidate;
    }
  }
  return null;
}

function parseJson(text: string, maxRows: number): FeedTable | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const records = asJsonArray(parsed);
  if (!records) return null;
  const usable = records.filter(
    (record): record is Record<string, unknown> => Boolean(record) && typeof record === "object",
  );

  // Unión de claves en orden de aparición: el feed puede omitir campos vacíos.
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const record of usable.slice(0, 200)) {
    for (const key of Object.keys(record)) {
      const normalized = normalizeKey(key);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      headers.push(normalized);
    }
  }

  const rows: string[][] = [];
  for (const record of usable) {
    if (rows.length >= maxRows) break;
    const byKey = new Map<string, string>();
    for (const [key, value] of Object.entries(record)) {
      byKey.set(normalizeKey(key), value === null || value === undefined ? "" : String(value));
    }
    rows.push(headers.map((header) => byKey.get(header) ?? ""));
  }
  return { headers, rows };
}

// ─── XML (feed diario) ────────────────────────────────────────────────────────

interface XmlFirm {
  busNm: string;
  legalNm: string;
  crd: string;
  secNb: string;
  firmType: string;
  status: string;
  location: string;
  /** `Cntry` de `<MainAddr>`: decide la puerta, no el texto. */
  country: string;
  /** `State` de `<MainAddr>`. */
  state: string;
  phone: string;
  website: string;
  filingDate: string;
  formVersion: string;
  /** Bloque crudo: sirve para el filtro de relevancia. */
  raw: string;
}

function attr(tag: string, name: string): string {
  const match = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`).exec(tag);
  return match?.[1] ? decodeXmlText(match[1]) : "";
}

function firstTag(block: string, name: string): string {
  return new RegExp(`<${name}\\b[^>]*>`).exec(block)?.[0] ?? "";
}

function textTag(block: string, name: string): string {
  const match = new RegExp(`<${name}\\b[^>]*>([^<]*)</${name}>`).exec(block);
  return match?.[1] ? decodeXmlText(match[1]) : "";
}

/**
 * Recorre `<Firm>…</Firm>` con una regex no greedy, tolerante a atributos en
 * cualquier orden. Se detiene al alcanzar `maxFirms` (el feed completo son
 * ~79 MB de XML; no se camina entero).
 */
function parseXmlFirms(xml: string, maxFirms: number): { firms: XmlFirm[]; scanned: number } {
  const firms: XmlFirm[] = [];
  const re = /<Firm>([\s\S]*?)<\/Firm>/g;
  let match: RegExpExecArray | null;
  let scanned = 0;

  while ((match = re.exec(xml)) !== null) {
    const block = match[1] ?? "";
    scanned += 1;

    const info = firstTag(block, "Info");
    const address = firstTag(block, "MainAddr");
    const registration = firstTag(block, "Rgstn");
    const filing = firstTag(block, "Filing");

    firms.push({
      busNm: attr(info, "BusNm"),
      legalNm: attr(info, "LegalNm"),
      crd: attr(info, "FirmCrdNb"),
      secNb: attr(info, "SECNb"),
      firmType: attr(registration, "FirmType"),
      status: attr(registration, "St"),
      location: [attr(address, "City"), attr(address, "State"), attr(address, "Cntry")]
        .filter(Boolean)
        .join(", "),
      country: attr(address, "Cntry"),
      state: attr(address, "State"),
      phone: attr(address, "PhNb"),
      website: textTag(block, "WebAddr"),
      filingDate: attr(filing, "Dt"),
      formVersion: attr(filing, "FormVrsn"),
      raw: block,
    });

    if (firms.length >= maxFirms) break;
  }

  return { firms, scanned };
}

// ─── candidato ────────────────────────────────────────────────────────────────

interface AdvFields {
  company: string;
  legalName?: string;
  crd?: string;
  secNumber?: string;
  firmType?: string;
  status?: string;
  location?: string;
  /** País de la oficina principal tal como lo publica el feed. */
  country?: string;
  /** Estado/provincia de la oficina principal (`TX`, `MX`…). */
  state?: string;
  website?: string;
  phone?: string;
  personName?: string;
  role?: string;
  emails?: string[];
  publishedAt: string | null;
  fallbackUrl: string;
}

/** `true` si el valor es una fecha interpretable. */
function isoDate(value: string): string | null {
  if (!value) return null;
  const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (isoDay) {
    const parsed = new Date(`${isoDay[1]}-${isoDay[2]}-${isoDay[3]}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  const usDay = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (usDay) {
    const parsed = new Date(
      Date.UTC(Number(usDay[3]), Number(usDay[1]) - 1, Number(usDay[2])),
    );
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

/**
 * Texto = sólo campos literales del feed, en el orden en que se leen. Es el
 * canal por el que el extractor encuentra empresa, persona y correo.
 */
function toCandidate(fields: AdvFields): RawCandidate {
  const { company } = fields;
  const text = [
    `Asesor de inversiones registrado (Form ADV): ${company}`,
    fields.legalName && fields.legalName !== company ? `Razón social: ${fields.legalName}` : "",
    fields.crd ? `CRD: ${fields.crd}` : "",
    fields.secNumber ? `SEC#: ${fields.secNumber}` : "",
    fields.firmType ? `Tipo de registro: ${fields.firmType}` : "",
    fields.status ? `Estatus SEC: ${fields.status}` : "",
    fields.location ? `Oficina principal: ${fields.location}` : "",
    fields.website ? `Sitio web: ${fields.website}` : "",
    fields.phone ? `Teléfono: ${fields.phone}` : "",
    fields.personName ? `Persona en el feed: ${fields.personName}` : "",
    fields.role ? `Cargo en el feed: ${fields.role}` : "",
    ...(fields.emails ?? []).map((email) => `Correo en el feed: ${email}`),
  ]
    .filter(Boolean)
    .join("\n");

  // URL del registro público sólo si el CRD permite construirla sin adivinar.
  const registry = /^\d{1,7}$/.test(fields.crd ?? "");
  // La puerta la decide el **domicilio**, no el texto: un asesor con oficina
  // principal en México o LATAM es oficina de familia (MX_FAMILY); fuera de esa
  // región es capital paciente. Sin país determinable no se supone México: la
  // fila entra sin puerta y el motivo queda escrito.
  const door = advDoor({ country: fields.country, state: fields.state });
  return {
    sourceType: "adv",
    sourceUrl: registry ? `${ADVISER_PROFILE_URL}/${fields.crd}` : fields.fallbackUrl,
    sourceTitle: `${company} · Form ADV`.slice(0, 300),
    publisher: "SEC",
    company,
    publishedAt: fields.publishedAt,
    text,
    door: door.door,
    doorBasis: door.basis,
    // Domicilio de la oficina principal tal como lo publica el feed. Es dato de
    // la fuente, no una inferencia: decide el idioma del copy y se guarda.
    country: fields.country?.trim() || null,
    state: fields.state?.trim() || null,
    note: registry
      ? "registro Form ADV: sin persona ni correo salvo que el feed los publique"
      : "fila de feed ADV sin CRD numérico: la URL apunta a la procedencia, no al registro",
  };
}

// ─── recolector ───────────────────────────────────────────────────────────────

function relevanceFilter(spec: JobSpec): ((rawRow: string) => boolean) | null {
  // El job puede declarar los términos de relevancia para `adv`
  // (`rules.sourceRelevance.adv`). Si existen, mandan: así un registro masivo de
  // asesores no consume el cupo con bancos, prestamistas o nóminas, y el criterio
  // queda auditable en el job, no escondido en el colector.
  const scoped = relevanceTerms(spec, "adv");
  if (scoped.length > 0) {
    return (rawRow: string) => matchesRelevanceTerms(rawRow, scoped);
  }

  const queryTokens = spec.query
    .toLowerCase()
    .split(/[^a-z0-9áéíóúñ]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 3)
    .slice(0, 6);
  const keywords = spec.keywords
    .map((keyword) => keyword.trim().toLowerCase())
    .filter((keyword) => keyword.length > 1)
    .slice(0, 8);
  if (queryTokens.length === 0 && keywords.length === 0) return null;

  return (rawRow: string) => {
    const haystack = rawRow.toLowerCase();
    const keywordHit = keywords.length > 0 && keywords.some((keyword) => haystack.includes(keyword));
    const queryHit = queryTokens.length > 0 && queryTokens.every((token) => haystack.includes(token));
    // Con palabras clave basta una; sin ellas se exige la consulta completa.
    return keywords.length > 0 ? keywordHit || queryHit : queryHit;
  };
}

function empty(source: "adv", warning: string, started: number): SourceResult {
  return { source, candidates: [], warning, ms: Date.now() - started };
}

const FEED_BASE = "https://reports.adviserinfo.sec.gov/reports/CompilationReports";

/**
 * Zona horaria con la que se decide "hoy" y "ayer" del corte diario.
 * El corte se publica con horario del Este de EE. UU.; se usa la fecha de
 * **America/Mexico_City** (zona de operación del ecosistema) para no pedir
 * nunca un día futuro y para que el fallback sea estable de un día a otro.
 */
const FEED_TIME_ZONE = "America/Mexico_City";

const FEED_ACCEPT =
  "application/gzip,application/x-gzip,text/xml,application/xml,text/csv,application/json,text/plain;q=0.9,*/*;q=0.5";

function datePartsIn(timeZone: string, date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string): number => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/** Clave `MM_DD_YYYY` del corte, desplazada en días sin cruzar husos ni DST. */
function feedDateKey(offsetDays: number, now: Date): string {
  const base = datePartsIn(FEED_TIME_ZONE, now);
  const shifted = new Date(
    Date.UTC(base.year, base.month - 1, base.day, 12) - offsetDays * 86_400_000,
  );
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${pad(shifted.getUTCMonth() + 1)}_${pad(shifted.getUTCDate())}_${shifted.getUTCFullYear()}`;
}

/**
 * URLs del corte diario que se intentan, en orden: hoy y ayer.
 * Patrón verificado: `IA_FIRM_SEC_Feed_MM_DD_YYYY.xml.gz`.
 */
export function dailyAdvFeedUrls(now: Date = new Date()): string[] {
  return [0, 1].map(
    (offset) => `${FEED_BASE}/IA_FIRM_SEC_Feed_${feedDateKey(offset, now)}.xml.gz`,
  );
}

type FeedFetch =
  | { ok: true; payload: Buffer; url: string }
  | { ok: false; status: string; url: string };

async function fetchFeed(url: string): Promise<FeedFetch> {
  try {
    const response = await politeFetch(url, {
      skipRobots: true,
      accept: FEED_ACCEPT,
      timeoutMs: 25_000,
      maxSizeBytes: MAX_BYTES,
    });
    if (!response.ok) return { ok: false, status: `HTTP ${response.status}`, url };
    const payload = Buffer.from(await response.arrayBuffer());
    if (payload.length === 0) return { ok: false, status: "cuerpo vacío", url };
    return { ok: true, payload, url };
  } catch (error) {
    return { ok: false, status: (error as Error).message ?? "error de red", url };
  }
}

export async function collectAdv(
  spec: JobSpec,
  limit: number,
  /** Reloj inyectable: por defecto el momento de la corrida. */
  now: Date = new Date(),
): Promise<SourceResult> {
  const started = Date.now();
  const configured = (process.env.ADV_FEED_URL ?? "").trim();
  // Con ADV_FEED_URL se respeta tal cual; sin ella se usa el corte diario de la
  // SEC (hoy y, si aún no está publicado, ayer). Como mucho dos intentos.
  const targets = configured ? [configured] : dailyAdvFeedUrls(now);
  const maxCandidates = Math.max(1, limit);

  const attempts: Array<{ url: string; status: string }> = [];
  let fetched: FeedFetch | null = null;

  for (const url of targets) {
    const result = await fetchFeed(url);
    if (result.ok) {
      fetched = result;
      break;
    }
    attempts.push({ url, status: result.status });
    // Sólo se cae al corte anterior si el de hoy no está publicado todavía.
    if (configured || !/^HTTP (403|404)$/.test(result.status)) break;
  }

  if (!fetched) {
    const detail = attempts.map((attempt) => `${attempt.url} → ${attempt.status}`).join("; ");
    return empty(
      "adv",
      configured
        ? `ADV_FEED_URL no respondió: ${detail}`
        : `el corte diario del Form ADV no está disponible (${detail}). Define ADV_FEED_URL con un CSV o JSON propio para usar otra fuente`,
      started,
    );
  }

  const payload = fetched.payload;
  const feedUrl = fetched.url;
  const warnings: string[] = [];
  if (!configured && attempts.length > 0) {
    // El fallback no es silencioso: queda registrado con el status de cada intento.
    warnings.push(
      `corte del día no disponible (${attempts
        .map((attempt) => `${attempt.url} → ${attempt.status}`)
        .join("; ")}): se usó ${feedUrl}`,
    );
  }

  // 1. ZIP: no se descomprime sin dependencia (el CSV oficial dentro del ZIP sí
  //    se procesa si el operador lo publica suelto).
  if (isZip(payload)) {
    return empty(
      "adv",
      "ADV_FEED_URL entrega ZIP: esta fuente procesa XML, CSV o JSON sin dependencias. Descomprime la entrega oficial de la SEC y publica el CSV (o un XML/JSON equivalente) en una URL accesible",
      started,
    );
  }

  // 2. GZIP → descompresión nativa. El feed diario son ~7 MB que rinden ~79 MB.
  //    `content-encoding: gzip` lo normaliza el cliente HTTP: si el servidor ya
  //    lo declaró, llega XML plano y entra por la rama 3; si llega comprimido,
  //    los bytes mágicos `1f 8b` son la señal fiable (no la URL).
  let inflated: Buffer = payload;
  if (isGzip(payload)) {
    try {
      inflated = gunzipSync(payload, { maxOutputLength: MAX_INFLATED_BYTES });
    } catch (error) {
      return empty(
        "adv",
        `no se pudo descomprimir el feed GZIP: ${(error as Error).message ?? "error de zlib"}`,
        started,
      );
    }
    if (isZip(inflated)) {
      return empty(
        "adv",
        "el feed GZIP contiene un ZIP: esta fuente procesa XML, CSV o JSON. Publica el archivo interno en una URL accesible",
        started,
      );
    }
  }

  const body = decodePayload(inflated);
  if (!body.trim()) return empty("adv", "el feed ADV llegó vacío", started);

  const matches = relevanceFilter(spec);

  // 3. XML (feed diario).
  const trimmed = body.trimStart();
  if (trimmed.startsWith("<?xml") || /^<IAPDFirmSECReport\b/i.test(trimmed)) {
    const { firms, scanned } = parseXmlFirms(body, Math.min(MAX_SCAN, Math.max(maxCandidates * 200, 400)));
    const candidates: RawCandidate[] = [];

    for (const firm of firms) {
      if (candidates.length >= maxCandidates) break;
      const company = firm.busNm || firm.legalNm;
      if (!company) continue;
      if (matches && !matches(firm.raw)) continue;

      candidates.push(
        toCandidate({
          company,
          legalName: firm.legalNm,
          crd: firm.crd,
          secNumber: firm.secNb,
          firmType: firm.firmType,
          status: firm.status,
          location: firm.location,
          country: firm.country,
          state: firm.state,
          website: firm.website,
          phone: firm.phone,
          publishedAt: isoDate(firm.filingDate),
          fallbackUrl: feedUrl,
        }),
      );
    }

    if (candidates.length === 0) {
      warnings.push(
        matches
          ? `ninguna de ${scanned} firmas leídas del XML coincide con la consulta: revisa los términos`
          : `el XML no devolvió firmas utilizables (${scanned} leídas)`,
      );
    }
    return {
      source: "adv",
      candidates,
      warning: warnings.length ? warnings.join(" · ") : undefined,
      ms: Date.now() - started,
    };
  }

  // 4. JSON y CSV.
  const table =
    parseJson(body, MAX_SCAN) ??
    (trimmed.startsWith("{") || trimmed.startsWith("[") ? null : parseCsv(body, MAX_SCAN));
  if (!table) {
    return empty(
      "adv",
      "formato del feed ADV no reconocido: se espera XML (feed diario de la SEC), CSV o JSON",
      started,
    );
  }

  const { headers, rows } = table;
  if (headers.length === 0) return empty("adv", "el feed ADV no tiene encabezado reconocible", started);

  const columns = {
    company: findColumn(headers, COLUMN_ALIASES.company),
    legalName: findColumn(headers, COLUMN_ALIASES.legalName),
    crd: findColumn(headers, COLUMN_ALIASES.crd),
    secNumber: findColumn(headers, COLUMN_ALIASES.secNumber),
    personName: findColumn(headers, COLUMN_ALIASES.personName),
    role: findColumn(headers, COLUMN_ALIASES.role),
    website: findColumn(headers, COLUMN_ALIASES.website),
    publishedAt: findColumn(headers, COLUMN_ALIASES.publishedAt),
    city: findColumn(headers, COLUMN_ALIASES.city),
    state: findColumn(headers, COLUMN_ALIASES.state),
    country: findColumn(headers, COLUMN_ALIASES.country),
    firmType: findColumn(headers, COLUMN_ALIASES.firmType),
    status: findColumn(headers, COLUMN_ALIASES.status),
    phone: findColumn(headers, COLUMN_ALIASES.phone),
  };
  // Correo: sólo si el feed publica una columna de correo (no existe en la SEC).
  const emailColumns = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => header.includes("email") || header.includes("correo"))
    .map(({ index }) => index);

  if (columns.company < 0) {
    return empty(
      "adv",
      "el feed ADV no tiene columna de nombre del asesor (Primary Business Name / BusNm)",
      started,
    );
  }

  const candidates: RawCandidate[] = [];
  let scanned = 0;

  for (const row of rows) {
    if (candidates.length >= maxCandidates) break;
    scanned += 1;

    const company = cell(row, columns.company);
    if (!company) continue;
    if (matches && !matches(row.join(" "))) continue;

    candidates.push(
      toCandidate({
        company,
        legalName: cell(row, columns.legalName),
        crd: cell(row, columns.crd),
        secNumber: cell(row, columns.secNumber),
        personName: cell(row, columns.personName),
        role: cell(row, columns.role),
        website: cell(row, columns.website),
        firmType: cell(row, columns.firmType),
        status: cell(row, columns.status),
        phone: cell(row, columns.phone),
        country: cell(row, columns.country),
        state: cell(row, columns.state),
        location: [cell(row, columns.city), cell(row, columns.state), cell(row, columns.country)]
          .filter(Boolean)
          .join(", "),
        emails: emailColumns
          .map((index) => cell(row, index))
          .filter((value) => /\S+@\S+\.\S+/.test(value)),
        publishedAt: isoDate(cell(row, columns.publishedAt)),
        fallbackUrl: feedUrl,
      }),
    );
  }

  if (candidates.length === 0) {
    warnings.push(
      matches
        ? `ninguna de ${scanned} filas escaneadas coincide con la consulta: revisa los términos o el feed ADV`
        : `el feed ADV no devolvió filas utilizables (${rows.length} escaneadas)`,
    );
  } else if (rows.length > scanned) {
    warnings.push(`feed ADV truncado a ${scanned} filas escaneadas de ${rows.length}`);
  }

  return {
    source: "adv",
    candidates,
    warning: warnings.length ? warnings.join(" · ") : undefined,
    ms: Date.now() - started,
  };
}

function findColumn(headers: string[], aliases: readonly string[]): number {
  for (const alias of aliases) {
    const index = headers.indexOf(alias);
    if (index >= 0) return index;
  }
  return -1;
}

function cell(row: string[], index: number): string {
  if (index < 0) return "";
  return (row[index] ?? "").trim();
}
