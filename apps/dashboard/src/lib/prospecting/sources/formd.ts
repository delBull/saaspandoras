import { FORMD_DOOR } from "../doors";
import { politeFetch } from "../http";
import { matchesRelevanceTerms, relevanceTerms } from "../spec";
import type { JobSpec, RawCandidate, SourceResult } from "../types";

/**
 * Fuente `formd` — SEC Form D (aviso de oferta privada de valores).
 *
 * Es donde están los fondos levantando capital: cada Form D es un emisor que
 * acaba de abrir (o ampliar) una oferta privada. Aporta hechos duros y
 * verificables: emisor, estado, fecha, tipo de fondo y URL del filing.
 *
 * Datos verificados (dic. 2026, sec.gov):
 *  - Índice diario por tipo de formulario, texto plano:
 *      https://www.sec.gov/Archives/edgar/daily-index/YYYY/QTRn/form.YYYYMMDD.idx
 *    Encabezado de 11 líneas y después una línea por presentación:
 *      D                22C Capital III Plus, L.P.   2167587   20261204   edgar/data/2167587/0002167587-26-000001.txt
 *  - El índice del día sólo existe cuando EDGAR ya cerró el día: se descubre el
 *    día más reciente listando el directorio del trimestre, no adivinando fechas.
 *  - La presentación completa (`….txt`) trae el XML del Form D con
 *    `<primaryIssuer>` (emisor, dirección, estado), `<relatedPersonsList>`
 *    (personas y relación) y `<signatureBlock>` (firmante y cargo).
 *
 * Contrato: `RawCandidate`, `publisher: 'SEC'`, `sourceUrl` obligatoria. Se
 * respeta robots.txt y el rate limit de `politeFetch` (1 req/s por host); la SEC
 * exige además un User-Agent identificable, que ya envía el transporte. Nada se
 * inventa: el estado que no se puede leer se reporta como tal y el filing se
 * descarta en lugar de suponerlo.
 */

const DAILY_INDEX_BASE = "https://www.sec.gov/Archives/edgar/daily-index";
const ARCHIVES_BASE = "https://www.sec.gov/Archives";

const MAX_LISTING_BYTES = 8 * 1024 * 1024;
const MAX_INDEX_BYTES = 8 * 1024 * 1024;
const MAX_SUBMISSION_BYTES = 4 * 1024 * 1024;

/** Días de índice que se recorren como máximo (de más reciente a más viejo). */
const MAX_INDEX_DAYS = 4;
/** Documentos que se descargan como máximo por corrida (1 req/s ⇒ ~12 s). */
const MAX_SUBMISSION_FETCHES = 12;
/** Líneas del índice examinadas por día. */
const MAX_ROWS_PER_DAY = 4_000;
/** Personas relacionadas que se escriben en el texto (las demás no aportan). */
const MAX_RELATED_PERSONS = 3;

/** Mercados donde opera el ecosistema. `FORMD_STATES=*` desactiva el filtro. */
const DEFAULT_TARGET_STATES = ["FL", "NY", "TX", "CA", "MX"];

const FORM_D_TYPES = new Set(["D", "D/A"]);

// ─── fechas ──────────────────────────────────────────────────────────────────

function datePartsIn(
  timeZone: string,
  date: Date,
): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string): number => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/**
 * Clave `YYYYMMDD` del día `offsetDays` atrás. Se calcula sobre la fecha del
 * Este de EE. UU. porque EDGAR fecha con su propio día y pedir "hoy" en otra
 * zona horaria devolvería un día que todavía no existe.
 */
function dayKey(offsetDays: number, now: Date): string {
  const base = datePartsIn("America/New_York", now);
  const shifted = new Date(
    Date.UTC(base.year, base.month - 1, base.day, 12) - offsetDays * 86_400_000,
  );
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${shifted.getUTCFullYear()}${pad(shifted.getUTCMonth() + 1)}${pad(shifted.getUTCDate())}`;
}

function quarterPath(key: string): string {
  const year = key.slice(0, 4);
  const month = Number(key.slice(4, 6));
  const quarter = Math.min(4, Math.max(1, Math.ceil(month / 3)));
  return `${year}/QTR${quarter}`;
}

/** Trimestre anterior, para cuando el actual todavía no tiene índices. */
function previousQuarterPath(now: Date): string {
  const base = datePartsIn("America/New_York", now);
  const quarter = Math.min(4, Math.max(1, Math.ceil(base.month / 3)));
  if (quarter > 1) return `${base.year}/QTR${quarter - 1}`;
  return `${base.year - 1}/QTR4`;
}

function isoFromDayKey(key: string): string | null {
  if (!/^\d{8}$/.test(key)) return null;
  const parsed = new Date(`${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

// ─── red ─────────────────────────────────────────────────────────────────────

type Fetched =
  | { ok: true; body: string }
  | { ok: false; status: string };

async function fetchText(
  url: string,
  options: { accept: string; maxSizeBytes: number },
): Promise<Fetched> {
  try {
    // `skipRobots: false` a propósito: el Archivo de EDGAR se consulta como
    // página pública, y su robots.txt permite justo estas rutas.
    const response = await politeFetch(url, {
      accept: options.accept,
      timeoutMs: 20_000,
      maxSizeBytes: options.maxSizeBytes,
    });
    if (!response.ok) return { ok: false, status: `HTTP ${response.status}` };
    const body = await response.text();
    if (!body.trim()) return { ok: false, status: "cuerpo vacío" };
    return { ok: true, body };
  } catch (error) {
    if (error instanceof Error && error.name === "RobotsBlockedError") {
      return { ok: false, status: "bloqueado por robots.txt" };
    }
    return { ok: false, status: (error as Error).message ?? "error de red" };
  }
}

/**
 * Días con índice publicado, del más reciente al más viejo.
 *
 * Se lee el directorio del trimestre: EDGAR publica el índice del día cuando
 * cierra, y puede haber huecos (fin de semana, feriado, retraso). Adivinar
 * «ayer» cuesta peticiones y falla; el listado dice la verdad.
 */
async function recentIndexDays(
  count: number,
  now: Date,
): Promise<{ days: string[]; warnings: string[] }> {
  const warnings: string[] = [];
  const seen = new Set<string>();
  const buckets = [`${quarterPath(dayKey(0, now))}`, previousQuarterPath(now)].filter(
    (bucket, index, all) => all.indexOf(bucket) === index,
  );

  for (const bucket of buckets) {
    // Segundo intento: trimestre anterior (la primera semana del trimestre).
    const url = `${DAILY_INDEX_BASE}/${bucket}/`;
    const listing = await fetchText(url, {
      accept: "text/html",
      maxSizeBytes: MAX_LISTING_BYTES,
    });
    if (!listing.ok) {
      warnings.push(`listado del índice diario ${bucket}: ${listing.status}`);
      continue;
    }
    for (const match of listing.body.matchAll(/form\.(\d{8})\.idx/g)) {
      if (match[1]) seen.add(match[1]);
    }
    if (seen.size >= count) break;
  }

  const days = [...seen].sort().reverse().slice(0, count);
  if (days.length === 0) {
    warnings.push("no se encontró ningún índice diario publicado para el trimestre en curso");
  }
  return { days, warnings };
}

// ─── índice diario ───────────────────────────────────────────────────────────

interface IndexRow {
  formType: string;
  company: string;
  cik: string;
  filedAt: string;
  /** Ruta relativa dentro de /Archives, p. ej. `edgar/data/CIK/ACCESION.txt`. */
  filePath: string;
}

const INDEX_LINE_RE = /^\s*(D(?:\/A)?)\s+(.+?)\s+(\d{1,10})\s+(\d{8})\s+(edgar\/\S+)\s*$/;

/** Filas de Form D (D y D/A) del índice diario, en el orden publicado. */
export function parseDailyFormIndex(body: string, maxRows = MAX_ROWS_PER_DAY): IndexRow[] {
  const rows: IndexRow[] = [];
  for (const line of body.split(/\r?\n/)) {
    if (rows.length >= maxRows) break;
    const match = INDEX_LINE_RE.exec(line);
    if (!match) continue;
    const formType = match[1] ?? "";
    if (!FORM_D_TYPES.has(formType)) continue;
    const company = (match[2] ?? "").trim();
    if (!company) continue;
    rows.push({
      formType,
      company,
      cik: match[3] ?? "",
      filedAt: match[4] ?? "",
      filePath: match[5] ?? "",
    });
  }
  return rows;
}

// ─── XML del Form D ──────────────────────────────────────────────────────────

function decodeXmlText(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function xmlBlock(body: string, tag: string): string | null {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(body);
  return match?.[1] ?? null;
}

function xmlValue(body: string | null, tag: string): string | null {
  if (!body) return null;
  const raw = xmlBlock(body, tag);
  if (raw === null) return null;
  const value = decodeXmlText(raw.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return value ? value.slice(0, 200) : null;
}

function xmlValues(body: string, tag: string, max = 10): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  for (const match of body.matchAll(re)) {
    const value = decodeXmlText((match[1] ?? "").replace(/<[^>]+>/g, " ")).trim();
    if (value) out.push(value);
    if (out.length >= max) break;
  }
  return out;
}

const PLACEHOLDER_NAME = /^(?:n\/?a|none|no name)$/i;

function personName(block: string): string | null {
  const nameBlock = xmlBlock(block, "relatedPersonName");
  if (!nameBlock) return null;
  const parts = ["firstName", "middleName", "lastName"]
    .map((tag) => xmlValue(nameBlock, tag))
    .filter((part): part is string => Boolean(part) && !PLACEHOLDER_NAME.test(part ?? ""));
  const joined = parts.join(" ").trim();
  return joined ? joined.slice(0, 200) : null;
}

interface RelatedPerson {
  name: string;
  role: string | null;
}

function relatedPersons(submission: string): RelatedPerson[] {
  const list = xmlBlock(submission, "relatedPersonsList");
  if (!list) return [];
  const out: RelatedPerson[] = [];
  const re = /<relatedPersonInfo>([\s\S]*?)<\/relatedPersonInfo>/g;
  for (const match of list.matchAll(re)) {
    if (out.length >= MAX_RELATED_PERSONS) break;
    const block = match[1] ?? "";
    const name = personName(block);
    if (!name) continue;
    const relationship = xmlValue(block, "relationship");
    const clarification = xmlValue(block, "relationshipClarification");
    out.push({ name, role: [relationship, clarification].filter(Boolean).join(" · ") || null });
  }
  return out;
}

/** Campos del SGML de cabecera; sirven de respaldo cuando el XML no los trae. */
function headerField(submission: string, label: string): string | null {
  const end = submission.indexOf("</SEC-HEADER>");
  const header = end > 0 ? submission.slice(0, end) : submission.slice(0, 20_000);
  const match = new RegExp(`${label}:[\\s\\t]*([^\\r\\n]+)`).exec(header);
  const value = match?.[1]?.trim();
  return value ? value.slice(0, 200) : null;
}

function headerBusinessState(submission: string): string | null {
  const end = submission.indexOf("</SEC-HEADER>");
  const header = end > 0 ? submission.slice(0, end) : submission.slice(0, 20_000);
  const block = /BUSINESS ADDRESS:([\s\S]*?)(?:\n\t[A-Z]|<\/SEC-HEADER>|$)/.exec(header)?.[1];
  if (!block) return null;
  const state = /STATE:\s*([A-Z]{2,4})/.exec(block)?.[1];
  return state ?? null;
}

export interface FormDFields {
  issuer: string;
  /** Código de estado/país de la oficina principal (p. ej. `NY`, `MX`). */
  state: string | null;
  stateDescription: string | null;
  stateSource: "issuer" | "header" | null;
  city: string | null;
  jurisdiction: string | null;
  entityType: string | null;
  industry: string | null;
  fundType: string | null;
  totalOffering: string | null;
  totalSold: string | null;
  exemptions: string[];
  persons: RelatedPerson[];
  signer: string | null;
  signerTitle: string | null;
  phone: string | null;
  /** Documento principal dentro del Archivo, tomado del propio filing. */
  primaryDocument: string | null;
  accession: string | null;
}

function parseFormD(submission: string, fallbackIssuer: string): FormDFields {
  const issuer = xmlBlock(submission, "primaryIssuer");
  const issuerAddress = issuer ? xmlBlock(issuer, "issuerAddress") : null;
  const offering = xmlBlock(submission, "offeringData") ?? submission;
  const industryGroup = xmlBlock(offering, "industryGroup");
  const fundInfo = industryGroup ? xmlBlock(industryGroup, "investmentFundInfo") : null;
  const exemptionBlock = xmlBlock(offering, "federalExemptionsExclusions");
  const signature = xmlBlock(offering, "signature");

  const xmlState = xmlValue(issuerAddress, "stateOrCountry")?.toUpperCase() ?? null;
  const headerState = headerBusinessState(submission);

  return {
    issuer: xmlValue(issuer, "entityName") ?? headerField(submission, "COMPANY CONFORMED NAME") ?? fallbackIssuer,
    state: xmlState ?? headerState,
    stateDescription: xmlValue(issuerAddress, "stateOrCountryDescription"),
    stateSource: xmlState ? "issuer" : headerState ? "header" : null,
    city: xmlValue(issuerAddress, "city"),
    jurisdiction: xmlValue(issuer, "jurisdictionOfInc") ?? headerField(submission, "STATE OF INCORPORATION"),
    entityType: xmlValue(issuer, "entityType"),
    industry: industryGroup ? xmlValue(industryGroup, "industryGroupType") : null,
    fundType: fundInfo ? xmlValue(fundInfo, "investmentFundType") : null,
    totalOffering: xmlValue(offering, "totalOfferingAmount"),
    totalSold: xmlValue(offering, "totalAmountSold"),
    exemptions: exemptionBlock ? xmlValues(exemptionBlock, "item") : [],
    persons: relatedPersons(submission),
    signer: xmlValue(signature, "signatureName") ?? xmlValue(signature, "nameOfSigner"),
    signerTitle: xmlValue(signature, "signatureTitle"),
    phone: xmlValue(issuer, "issuerPhoneNumber") ?? headerField(submission, "BUSINESS PHONE"),
    primaryDocument: documentFileName(submission),
    accession: headerField(submission, "ACCESSION NUMBER"),
  };
}

/** `<FILENAME>` del documento principal declarado por la propia presentación. */
function documentFileName(submission: string): string | null {
  const filename = /<FILENAME>\s*([^\s<]+)\s*</i.exec(submission)?.[1];
  if (!filename) return null;
  if (!/\.(txt|htm|html|xml)$/i.test(filename)) return null;
  return filename.trim().slice(0, 200);
}

function submissionUrl(row: IndexRow): string {
  return `${ARCHIVES_BASE}/${row.filePath}`;
}

function primaryDocumentUrl(row: IndexRow, fields: FormDFields): string {
  const accession = (fields.accession ?? "").replace(/[^0-9]/g, "");
  if (!fields.primaryDocument || !accession || !row.cik) return submissionUrl(row);
  return `${ARCHIVES_BASE}/edgar/data/${row.cik}/${accession}/${fields.primaryDocument}`;
}

// ─── estados objetivo ────────────────────────────────────────────────────────

/** Códigos objetivo (mayúsculas). Lista vacía = sin filtro. */
export function targetStates(): string[] {
  const configured = (process.env.FORMD_STATES ?? "").trim();
  if (!configured) return [...DEFAULT_TARGET_STATES];
  if (configured === "*" || /^all$/i.test(configured)) return [];
  return configured
    .split(/[^A-Za-z]+/)
    .map((state) => state.trim().toUpperCase())
    .filter((state) => state.length === 2 || state.length === 3);
}

/**
 * Alias literales de estado/país para cuando el filing no trae código.
 * Es una tabla fija, no una heurística: evita que «CAYMAN» se lea como California.
 */
const STATE_ALIASES: Record<string, string[]> = {
  FL: ["FL", "FLORIDA"],
  NY: ["NY", "NEW YORK"],
  TX: ["TX", "TEXAS"],
  CA: ["CA", "CALIFORNIA"],
  MX: ["MX", "MEXICO", "ESTADOS UNIDOS MEXICANOS", "MÉXICO"],
};

/**
 * El estado debe ser literal del filing; si no coincide, no entra.
 *
 * Se compara el **código** por igualdad estricta (un código extranjero nunca
 * coincide con un estado de EE. UU.) y, si el filing no trae código, la
 * descripción contra los alias conocidos de los estados objetivo. Nunca por
 * subcadena, que convertiría «CAYMAN» en California.
 */
export function stateInTargets(fields: FormDFields, targets: string[]): boolean {
  if (targets.length === 0) return true;
  const code = fields.state?.trim().toUpperCase() ?? "";
  if (code) return targets.includes(code);
  const literal = [fields.stateDescription, fields.jurisdiction]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.trim().toUpperCase());
  if (literal.length === 0) return false;
  return targets.some((target) =>
    (STATE_ALIASES[target] ?? [target]).some((alias) => literal.includes(alias)),
  );
}

// ─── candidato ───────────────────────────────────────────────────────────────

function toCandidate(row: IndexRow, fields: FormDFields): RawCandidate {
  const text = [
    `Formulario D (oferta privada): ${fields.issuer}`,
    `Tipo de formulario: ${row.formType}`,
    fields.state ? `Estado de la oficina principal: ${fields.state}` : "",
    fields.stateDescription && fields.stateDescription !== fields.state
      ? `Estado (descripción): ${fields.stateDescription}`
      : "",
    fields.city ? `Ciudad: ${fields.city}` : "",
    fields.jurisdiction ? `Jurisdicción de constitución: ${fields.jurisdiction}` : "",
    fields.entityType ? `Tipo de entidad: ${fields.entityType}` : "",
    fields.industry ? `Grupo de industria: ${fields.industry}` : "",
    fields.fundType ? `Tipo de fondo: ${fields.fundType}` : "",
    fields.totalOffering ? `Monto total de la oferta: ${fields.totalOffering}` : "",
    fields.totalSold ? `Monto vendido: ${fields.totalSold}` : "",
    fields.exemptions.length ? `Exenciones federales: ${fields.exemptions.join(", ")}` : "",
    fields.persons.length
      ? `Personas relacionadas en el filing: ${fields.persons
          .map((person) => (person.role ? `${person.name} — ${person.role}` : person.name))
          .join("; ")}`
      : "",
    fields.signer
      ? `Firmante: ${fields.signer}${fields.signerTitle ? ` — ${fields.signerTitle}` : ""}`
      : "",
    fields.phone ? `Teléfono: ${fields.phone}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    sourceType: "formd",
    sourceUrl: primaryDocumentUrl(row, fields),
    sourceTitle: `${row.formType} · ${fields.issuer}`.slice(0, 300),
    publisher: "SEC",
    company: fields.issuer,
    publishedAt: isoFromDayKey(row.filedAt),
    text,
    // Un Form D es un emisor que acaba de abrir una oferta privada: capital de
    // largo plazo por construcción. No se decide por lo que diga el texto.
    door: FORMD_DOOR.door,
    doorBasis: FORMD_DOOR.basis,
    // El filing publica `stateOrCountry` de la oficina principal. Se guarda como
    // `state` (código tal cual); el país no se deduce de un código de estado.
    state: fields.state?.trim() || null,
    country: null,
    note:
      fields.stateSource === "header"
        ? "estado tomado de la cabecera del filing (el XML no lo publicó)"
        : "el Form D no publica correo: el contacto se resuelve después, no se inventa",
  };
}

// ─── recolector ──────────────────────────────────────────────────────────────

function empty(warning: string, started: number, extra: string[] = []): SourceResult {
  return {
    source: "formd",
    candidates: [],
    warning: [...extra, warning].filter(Boolean).join(" · ") || undefined,
    ms: Date.now() - started,
  };
}

export async function collectFormD(
  spec: JobSpec,
  limit: number,
  /** Reloj inyectable: por defecto el momento de la corrida. */
  now: Date = new Date(),
): Promise<SourceResult> {
  const started = Date.now();
  const wanted = Math.max(1, Math.min(limit, MAX_SUBMISSION_FETCHES));
  const targets = targetStates();
  const scoped = relevanceTerms(spec, "formd");
  const warnings: string[] = [];

  const { days, warnings: discoveryWarnings } = await recentIndexDays(MAX_INDEX_DAYS, now);
  warnings.push(...discoveryWarnings);
  if (days.length === 0) {
    return empty("no hay índice diario de EDGAR disponible", started, warnings);
  }

  const candidates: RawCandidate[] = [];
  let scanned = 0;
  let fetched = 0;
  let stateMisses = 0;
  let stateUnknown = 0;
  const failures: string[] = [];

  for (const day of days) {
    if (candidates.length >= wanted || fetched >= MAX_SUBMISSION_FETCHES) break;

    const indexUrl = `${DAILY_INDEX_BASE}/${quarterPath(day)}/form.${day}.idx`;
    const index = await fetchText(indexUrl, {
      accept: "text/plain",
      maxSizeBytes: MAX_INDEX_BYTES,
    });
    if (!index.ok) {
      warnings.push(`índice diario ${day}: ${index.status}`);
      continue;
    }

    const rows = parseDailyFormIndex(index.body);
    if (rows.length === 0) {
      warnings.push(`el índice ${day} no trae formularios D`);
      continue;
    }

    for (const row of rows) {
      if (candidates.length >= wanted || fetched >= MAX_SUBMISSION_FETCHES) break;
      if (scoped.length > 0 && !matchesRelevanceTerms(row.company, scoped)) continue;

      scanned += 1;
      fetched += 1;
      const submission = await fetchText(submissionUrl(row), {
        accept: "text/plain,text/html;q=0.9,*/*;q=0.5",
        maxSizeBytes: MAX_SUBMISSION_BYTES,
      });
      if (!submission.ok) {
        failures.push(`${row.company}: ${submission.status}`);
        continue;
      }

      const fields = parseFormD(submission.body, row.company);
      if (!fields.state) {
        stateUnknown += 1;
        continue;
      }
      if (!stateInTargets(fields, targets)) {
        stateMisses += 1;
        continue;
      }

      candidates.push(toCandidate(row, fields));
    }
  }

  if (failures.length > 0) {
    warnings.push(`${failures.length} filing(s) sin leer: ${failures.slice(0, 3).join("; ")}`);
  }
  if (candidates.length === 0) {
    warnings.push(
      [
        `${scanned} formulario(s) D examinado(s)`,
        stateMisses > 0 ? `${stateMisses} fuera de ${targets.join("/") || "cualquier estado"}` : "",
        stateUnknown > 0 ? `${stateUnknown} sin estado determinable` : "",
      ]
        .filter(Boolean)
        .join(" · ") || "sin formularios D utilizables",
    );
  } else if (stateMisses > 0 || stateUnknown > 0) {
    warnings.push(
      `descartados por estado: ${stateMisses} fuera de objetivo, ${stateUnknown} sin estado legible`,
    );
  }

  return {
    source: "formd",
    candidates,
    warning: warnings.length ? warnings.join(" · ") : undefined,
    ms: Date.now() - started,
  };
}
