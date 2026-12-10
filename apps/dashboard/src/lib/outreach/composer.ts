/**
 * ✉️ Composer de propuestas de primer contacto
 *
 * Convierte una fila de `nexus_prospects` en una **propuesta** de mensaje: no
 * envía nada, no cambia el estado del prospecto y no inventa datos. Lo que
 * produce es lo que un humano va a leer antes de decidir.
 *
 * El copy **no vive aquí**: vive en `variants.ts`, la matriz
 * audiencia × región × idioma × momento. El composer sólo resuelve la celda con
 * los datos de la fila y la arma.
 *
 * Reglas duras (heredadas de `docs/PROSPECCION-PRIMER-CONTACTO.md` y
 * `docs/COPY-ADAPTADO.md`):
 *  - La celda se elige por datos de la fila: puerta (audiencia), país/estado/
 *    idioma (idioma) y región **del job** (gancho). La geografía del prospecto
 *    no cambia la región del activo.
 *  - Sin puerta se usa la audiencia más genérica y la propuesta pierde los 15
 *    puntos de puerta, para que se vea en la calidad.
 *  - **Sin correo no hay propuesta.** Se devuelve `MISSING_EMAIL` y no se crea
 *    fila: escribir a un buzón supuesto quema el dominio.
 *  - El «hecho verificado» se arma **sólo** con columnas de la fila
 *    (`company`, `person_name`, `role`, `source_title`, `publisher`,
 *    `published_at`, `source_url`). Si no alcanza para citar la fuente, la
 *    propuesta sale sin hecho y con menos calidad; nunca se rellena con copy
 *    inventado.
 *  - `moment` sólo sale de `first_contact` si nadie lo pide: el seguimiento y la
 *    respuesta a un interesado son actos del operador, nunca del cron.
 *  - La variante usada se devuelve en `proposal.variant` y el cron la guarda en
 *    `outreach_proposals.payload.variant`.
 *  - El cuerpo pasa por `applyHumanizer` (`lib/content/humanizer-gate.ts`): se
 *    limpia y se mide con el umbral del tenant. Un score bajo se devuelve como
 *    `humanizer.verdict = "REVIEW"` y **no** impide la propuesta; un término
 *    prohibido sí (`FORBIDDEN_TERMS`, la propuesta no se crea).
 *  - Todo mensaje lleva la línea de baja del §5.3. Un mensaje por prospecto y
 *    sin seguimiento automático: eso lo garantiza el `unique` de la tabla, no
 *    este archivo.
 */

import { DOORS, type Door } from "@/lib/prospecting/types";
import { applyHumanizer, humanizerStamp, HumanizerBlockedError, type HumanizerStamp } from "@/lib/content/humanizer-gate";
import {
  cellFor,
  resolveAudience,
  resolveLanguage,
  resolveMoment,
  resolveRegion,
  type Audience,
  type Language,
  type Moment,
  type Region,
  type VariantTracker,
} from "./variants";

export { DEFAULT_SIGNATURE } from "./variants";

export type OutreachChannel = "email" | "whatsapp";

/** Fila mínima de `nexus_prospects` que necesita el composer. */
export interface ProspectInput {
  id: string;
  canonicalOrgId: string;
  company: string | null;
  personName: string | null;
  role: string | null;
  email: string | null;
  emailStatus: string;
  door: string | null;
  sourceType: string;
  sourceUrl: string;
  sourceTitle: string | null;
  publisher: string | null;
  /** ISO 8601 o `null`. */
  publishedAt: string | null;
  confidence: number;
  extraction: string;
  /**
   * País del prospecto (`nexus_prospects.country`, 0114). Decide el idioma,
   * nunca la región. Nulo = la fuente no lo publicó; no se deduce.
   */
  country?: string | null;
  /** Estado/provincia del prospecto (`TX`, `MX`…). Sólo decide idioma. */
  state?: string | null;
  /** Idioma declarado en la fila (`en`/`es`). Manda sobre país y puerta. */
  language?: string | null;
  /** Región del activo declarada en la fila, si alguna vez se conoce. */
  region?: string | null;
}


const UNSUBSCRIBE_LINE: Record<"en" | "es", string> = {
  en: 'If you would rather not hear from us again, reply "baja" and we will not write again.',
  es: 'Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a escribir.',
};

/** Regex de buzón. No valida entregabilidad: eso es trabajo del proveedor. */
const EMAIL_RE = /^[^\s@,;:<>()[\]\\]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function isDoor(value: string | null | undefined): value is Door {
  return typeof value === "string" && (DOORS as readonly string[]).includes(value);
}

export interface QualitySignals {
  /** +30 — `nexus_prospects.email_status = 'verified'`. */
  emailVerified: boolean;
  /** +20 — persona identificada con cargo publicado. */
  personWithRole: boolean;
  /** +20 — empresa con URL de fuente y título o editor citables. */
  companyWithSource: boolean;
  /** +15 — puerta asignada (sin ella se usa la audiencia genérica). */
  doorAssigned: boolean;
  /** 0–15 — confianza del extractor, escalada linealmente sobre 100. */
  extractionConfidence: number;
}

export interface QualityBreakdown {
  score: number;
  signals: QualitySignals;
  /** Qué falta, en lenguaje del operador. */
  gaps: string[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Calidad del lead para esta propuesta (0–100).
 *
 * Mide lo que hace enviable un mensaje: correo verificado, persona con cargo,
 * empresa citable, puerta asignada y confianza del extractor. No mide interés
 * del prospecto ni probabilidad de compra: eso no está en los datos.
 */
export function qualityBreakdown(prospect: ProspectInput): QualityBreakdown {
  const emailVerified = prospect.emailStatus === "verified";
  const personWithRole = Boolean(prospect.personName && prospect.role);
  // Un título vacío no es una cita: se descarta antes de contar.
  const citationCandidates = [prospect.sourceTitle, prospect.publisher]
    .map((value) => (value ?? "").trim())
    .filter((value) => value.length > 0);
  const companyWithSource = Boolean(
    prospect.company && prospect.sourceUrl && citationCandidates.length > 0,
  );
  const doorAssigned = isDoor(prospect.door);
  const confidence = Number(prospect.confidence);
  const extractionConfidence = Math.round(
    (clamp(Number.isFinite(confidence) ? confidence : 0, 0, 100) * 15) / 100,
  );

  const score = clamp(
    (emailVerified ? 30 : 0) +
      (personWithRole ? 20 : 0) +
      (companyWithSource ? 20 : 0) +
      (doorAssigned ? 15 : 0) +
      extractionConfidence,
    0,
    100,
  );

  const gaps: string[] = [];
  if (!emailVerified) gaps.push("correo sin verificar");
  if (!personWithRole) gaps.push("sin persona con cargo");
  if (!companyWithSource) gaps.push("sin empresa o fuente citable");
  if (!doorAssigned) gaps.push("sin puerta asignada");

  return {
    score,
    signals: { emailVerified, personWithRole, companyWithSource, doorAssigned, extractionConfidence },
    gaps,
  };
}

function cleanName(value: string | null): string | null {
  if (!value) return null;
  const text = value.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  return text || null;
}

/** Primer nombre, sin inventar: si la fuente trae «Team Carlos Iafigliola», no se usa. */
function firstName(value: string | null): string | null {
  const text = cleanName(value);
  if (!text) return null;
  const first = text.split(" ")[0] ?? "";
  if (!first || first.length < 2) return null;
  // Filas corruptas del extractor («Team Carlos Iafigliola President») no dan nombre.
  if (/^(team|the|mr|mrs|ms|dr)$/i.test(first)) return null;
  return first;
}

function formatDate(iso: string | null, language: "en" | "es"): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language === "es" ? "es-MX" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function cleanTitle(value: string | null): string | null {
  if (!value) return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text || null;
}

/**
 * Cita de la fuente tal como está en la fila. Si el título empieza con el
 * nombre de la empresa o de la persona, se recorta esa repetición: el dato
 * sigue siendo el de la fila, sólo deja de estar duplicado en la frase.
 */
function citation(prospect: ProspectInput): string | null {
  const title = cleanTitle(prospect.sourceTitle) ?? cleanTitle(prospect.publisher);
  if (!title) return null;

  let text = title;
  for (const prefix of [prospect.company, prospect.personName]) {
    const clean = cleanTitle(prefix);
    if (!clean) continue;
    const needle = clean.toLowerCase();
    const lower = text.toLowerCase();
    if (lower.startsWith(needle)) {
      text = text.slice(clean.length);
      break;
    }
    // La bandeja real trae títulos como «8-K · <empresa>»: el nombre va al final.
    if (lower.endsWith(needle)) {
      text = text.slice(0, text.length - clean.length);
      break;
    }
  }
  text = text.replace(/^[\s·|:,–—-]+/, "").replace(/[\s·|:,–—-]+$/, "").trim();
  if (!text) text = title;

  const publisher = cleanTitle(prospect.publisher);
  // Si el «editor» es la propia empresa o la persona, ya está en la frase: no
  // se repite entre paréntesis.
  const publisherIsEntity = [prospect.company, prospect.personName].some(
    (raw) => cleanTitle(raw)?.toLowerCase() === publisher?.toLowerCase(),
  );
  const withPublisher =
    publisher && !publisherIsEntity && !text.toLowerCase().includes(publisher.toLowerCase())
      ? `${text} (${publisher})`
      : text;

  return withPublisher.slice(0, 160);
}

/**
 * Hecho verificado, armado sólo con columnas de la fila.
 *
 * Devuelve `null` cuando no hay con qué citar la fuente: en ese caso el párrafo
 * se omite y la calidad ya lo refleja (§ «empresa con fuente citable»).
 */
export function buildVerifiedFact(prospect: ProspectInput, language: "en" | "es"): string | null {
  const source = citation(prospect);
  if (!source || !prospect.sourceUrl) return null;

  const date = formatDate(prospect.publishedAt, language);
  const record =
    language === "es"
      ? `registrado en ${source}${date ? `, ${date}` : ""}`
      : `recorded in ${source}${date ? `, ${date}` : ""}`;

  const person = cleanName(prospect.personName);
  const role = cleanName(prospect.role);
  const company = cleanName(prospect.company);

  if (person && role && company) return `${person}, ${role} at ${company} — ${record}.`;
  if (person && role) return `${person}, ${role} — ${record}.`;
  if (person && company) return `${person}, ${company} — ${record}.`;
  if (company) return `${company} — ${record}.`;
  if (person) return `${person} — ${record}.`;
  return null;
}

export interface ComposeOptions {
  channel?: OutreachChannel;
  /** Firma al pie. Por defecto la de la celda; un tenant la sustituye. */
  signature?: string;
  /**
   * Región **del activo**, declarada por el job (`spec.region`). Sin ella, la
   * celda usa el gancho neutro: nunca se deduce del país del prospecto.
   */
  region?: string | null;
  /**
   * Momento del mensaje. Sólo `first_contact` se compone por defecto; `follow_up`
   * y `replied` requieren que el operador los pida explícitamente.
   */
  moment?: string | null;
  /**
   * Memoria de lote por organización (anti-repetición de aperturas). El cron crea
   * una por lote; sin tracker el composer es puro y usa la primera apertura.
   */
  tracker?: VariantTracker;
  /**
   * Umbral del humanizador (0–100). El cron pasa el del tenant
   * (`resolveHumanizerPolicy`). Sin valor, 60 (umbral de la casa).
   */
  humanizerMinScore?: number;
}

/** Qué celda se usó y por qué. Se guarda en `payload.variant`. */
export interface VariantRecord {
  /** `<audiencia>.<región>.<idioma>.<momento>`. */
  id: string;
  audience: Audience;
  region: Region;
  language: Language;
  moment: Moment;
  /** Índice de la apertura elegida dentro de la celda. */
  openingIndex: number;
  /** `true` si la lista de aperturas se agotó en el lote y se repitió la última. */
  openingReused: boolean;
  door: Door | null;
  /** `false` cuando la fila no traía puerta (la propuesta pierde sus 15 puntos). */
  doorAssigned: boolean;
  /** De dónde salió la región: fila, job o celda neutra. */
  regionSource: "row" | "job" | "default";
  /** De dónde salió el idioma: fila, país/estado, puerta o default. */
  languageSource: "row" | "country" | "door" | "default";
  /** Si el momento lo pidió el operador o es el default. */
  momentSource: "default" | "operator";
  /** Si la firma la puso el tenant o es la de la celda. */
  signatureSource: "tenant" | "cell";
}

export interface ComposedProposal {
  channel: OutreachChannel;
  toEmail: string;
  subject: string;
  body: string;
  qualityScore: number;
  quality: QualityBreakdown;
  door: Door | null;
  language: Language;
  /** `true` si se usó la audiencia/celda neutra por falta de puerta. */
  neutralTemplate: boolean;
  /** Celda y apertura usadas. Es lo que se registra en `payload.variant`. */
  variant: VariantRecord;
  /**
   * Medida del humanizador sobre el cuerpo ya compuesto. `verdict: "REVIEW"`
   * no impide la propuesta: el humano que aprueba decide. La evidencia se
   * guarda en `payload.humanizer`.
   */
  humanizer: HumanizerStamp;
}

export type ComposeFailure =
  /** Sin correo en la fila: la propuesta no se genera. */
  | "MISSING_EMAIL"
  /** El correo de la fila no tiene forma de buzón. */
  | "INVALID_EMAIL"
  /** Sólo `email` está implementado; el resto de canales no tiene emisor. */
  | "CHANNEL_NOT_IMPLEMENTED"
  /** El copy (o la firma del tenant) contiene un término prohibido. */
  | "FORBIDDEN_TERMS";

export type ComposeResult =
  | { ok: true; proposal: ComposedProposal }
  | { ok: false; reason: ComposeFailure; detail: string };

/**
 * Genera la propuesta. **Nunca envía.**
 *
 * El resultado se persiste en `outreach_proposals` como `draft`; el envío es un
 * acto humano en `/admin/outreach`.
 */
export function composeOutreach(prospect: ProspectInput, options: ComposeOptions = {}): ComposeResult {
  const channel = options.channel ?? "email";

  if (channel !== "email") {
    return {
      ok: false,
      reason: "CHANNEL_NOT_IMPLEMENTED",
      detail: `canal "${channel}" sin emisor conectado (SPECIFICATION ONLY)`,
    };
  }

  const toEmail = (prospect.email ?? "").trim();
  if (!toEmail) {
    return {
      ok: false,
      reason: "MISSING_EMAIL",
      detail: "falta correo: el prospecto no trae buzón verificable en su fuente",
    };
  }
  if (!EMAIL_RE.test(toEmail)) {
    return {
      ok: false,
      reason: "INVALID_EMAIL",
      detail: "falta correo: el buzón de la fila no tiene forma válida",
    };
  }

  // ── La celda: audiencia por puerta, idioma por país/estado/puerta, región por
  //    el job, momento sólo si el operador lo pidió.
  const door = isDoor(prospect.door) ? prospect.door : null;
  const { audience, doorAssigned } = resolveAudience(door);
  const { language, source: languageSource } = resolveLanguage({
    language: prospect.language,
    country: prospect.country,
    state: prospect.state,
    door,
  });
  const { region, source: regionSource } = resolveRegion({
    rowRegion: prospect.region,
    jobRegion: options.region,
  });
  const { moment, source: momentSource } = resolveMoment(options.moment);
  const cell = cellFor(audience, region, language, moment);

  // La apertura sale de la lista de la celda; en lote, la primera que el tenant
  // no haya usado ya.
  const choice = options.tracker
    ? options.tracker.pick(prospect.canonicalOrgId, cell)
    : { index: 0, reused: false };
  const opening = cell.openings[choice.index] ?? cell.openings[0];
  const name = firstName(prospect.personName);
  const fact = buildVerifiedFact(prospect, cell.language);
  const tenantSignature = (options.signature ?? "").trim();
  const signature = tenantSignature || cell.signature;

  const paragraphs: string[] = [];
  const openingText = name
    ? (opening?.withName ?? "").replace("{name}", name)
    : (opening?.withoutName ?? "");
  if (openingText.trim()) paragraphs.push(openingText.trim());
  // Sin fuente no hay hecho: el párrafo se omite, no se rellena con copy.
  if (fact) paragraphs.push(cell.sourceProof.replace("{verifiedFact}", fact));
  paragraphs.push(cell.regionHook);
  paragraphs.push(cell.closing);

  const body = [...paragraphs, UNSUBSCRIBE_LINE[cell.language], signature].join("\n\n");
  const quality = qualityBreakdown(prospect);

  /**
   * Puerta del humanizador: limpia el cuerpo, lo mide y decide. Un texto por
   * debajo del umbral **no** se bloquea (`verdict: "REVIEW"`); un término
   * prohibido en el cuerpo o en la firma del tenant sí, y se reporta como
   * `FORBIDDEN_TERMS` en vez de reventar el lote del cron.
   */
  let humanized: ReturnType<typeof applyHumanizer>;
  try {
    humanized = applyHumanizer(body, {
      org: prospect.canonicalOrgId,
      surface: "outreach_email",
      minScore: options.humanizerMinScore,
    });
  } catch (error) {
    if (error instanceof HumanizerBlockedError) {
      return {
        ok: false,
        reason: "FORBIDDEN_TERMS",
        detail: `el copy contiene términos prohibidos: ${error.terms.join(", ")}`,
      };
    }
    throw error;
  }

  return {
    ok: true,
    proposal: {
      channel,
      toEmail,
      subject: cell.subject,
      body: humanized.text,
      qualityScore: quality.score,
      quality,
      door,
      language: cell.language,
      neutralTemplate: !doorAssigned,
      humanizer: humanizerStamp(humanized),
      variant: {
        id: cell.id,
        audience,
        region,
        language: cell.language,
        moment,
        openingIndex: choice.index,
        openingReused: choice.reused,
        door,
        doorAssigned,
        regionSource,
        languageSource,
        momentSource,
        signatureSource: tenantSignature ? "tenant" : "cell",
      },
    },
  };
}
