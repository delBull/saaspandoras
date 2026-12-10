/**
 * ✉️ Composer de propuestas de primer contacto
 *
 * Convierte una fila de `nexus_prospects` en una **propuesta** de mensaje: no
 * envía nada, no cambia el estado del prospecto y no inventa datos. Lo que
 * produce es lo que un humano va a leer antes de decidir.
 *
 * Reglas duras (heredadas de `docs/PROSPECCION-PRIMER-CONTACTO.md`):
 *  - Las plantillas son las cinco del documento (§4.1–§4.5), en código. No hay
 *    copy nuevo: sin puerta asignada se usa el mensaje más genérico del propio
 *    documento (`PATIENT_CAPITAL`), y la propuesta pierde los 15 puntos de
 *    puerta para que se vea en la calidad.
 *  - **Sin correo no hay propuesta.** Se devuelve `MISSING_EMAIL` y no se crea
 *    fila: escribir a un buzón supuesto quema el dominio.
 *  - El «hecho verificado» se arma **sólo** con columnas de la fila
 *    (`company`, `person_name`, `role`, `source_title`, `publisher`,
 *    `published_at`, `source_url`). Si no alcanza para citar la fuente, la
 *    propuesta sale sin hecho y con menos calidad; nunca se rellena con copy
 *    inventado.
 *  - Todo mensaje lleva la línea de baja del §5.3. Un mensaje por prospecto y
 *    sin seguimiento automático: eso lo garantiza el `unique` de la tabla, no
 *    este archivo.
 */

import { DOORS, type Door } from "@/lib/prospecting/types";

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
}

export interface OutreachTemplate {
  /** Puerta de la que sale el mensaje; `null` = plantilla neutra. */
  door: Door | null;
  language: "en" | "es";
  subject: string;
  /**
   * Párrafos con dos huecos opcionales: `{name}` y `{verifiedFact}`. Un párrafo
   * que sólo contiene un hueco vacío se omite entero (no deja línea en blanco).
   */
  paragraphs: string[];
}

/** Firma por defecto del documento. Un tenant puede sustituirla. */
export const DEFAULT_SIGNATURE = "Equipo de S'Narai";

/**
 * Plantillas del documento, literal. El texto no se reescribe aquí: si cambia
 * el documento, cambia este mapa.
 */
export const DOOR_TEMPLATES: Record<Door, OutreachTemplate> = {
  CONSOLIDATOR: {
    door: "CONSOLIDATOR",
    language: "en",
    subject: "Operating resort, Pacific Mexico — owner direct",
    paragraphs: [
      "Hello {name},",
      "{verifiedFact}",
      "We represent the owner of a hospitality asset on Mexico's Pacific coast. It is running today, with its team, licences and operating contracts already installed, so diligence starts on an existing record rather than on a construction plan. The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published. No documents are attached to this note. We would rather ask first whether the profile is relevant to you at all.",
      "Would an asset of that profile fit your 2027 review? A one-line yes or no is enough.",
    ],
  },
  PATIENT_CAPITAL: {
    door: "PATIENT_CAPITAL",
    language: "en",
    subject: "Single-asset hospitality asset, Pacific Mexico — owner direct",
    paragraphs: [
      "Hello {name},",
      "{verifiedFact}",
      "We represent the owner of a hospitality asset in operation on Mexico's Pacific coast. The property is running today, with its team, licences and operating contracts already installed; there is a record to review rather than a plan to be built. The mandate is owner-direct and off-market, and we are sharing it privately with a short list of long-term holders before opening anything. No documents are attached: if the profile is relevant, we will ask before sending more.",
      'Is a single-asset position of that profile within your current mandate? A one-line yes or no is enough; "not our segment" also closes the loop.',
    ],
  },
  BROKER: {
    door: "BROKER",
    language: "en",
    subject: "Owner-direct hospitality mandate, Pacific Mexico — first look",
    paragraphs: [
      "Hello {name},",
      "{verifiedFact}",
      "We hold an owner-direct mandate on a hospitality asset in operation on Mexico's Pacific coast: team, licences and operating contracts already installed, so diligence can start on an existing record. Before anything opens, we are showing it to a small number of advisers who cover this segment, to hear whether the profile reads clearly to buyers in your market. Nothing is attached to this first note.",
      'Do you cover owner-direct hospitality mandates in Mexico? One line is enough, and "not our segment" helps just as much.',
    ],
  },
  MX_FAMILY: {
    door: "MX_FAMILY",
    language: "es",
    subject: "Activo hotelero en operación, Pacífico mexicano — sin proceso abierto",
    paragraphs: [
      "Estimado {name}:",
      "{verifiedFact}",
      "Representamos directamente al propietario de un activo hotelero en operación en el Pacífico mexicano. Opera hoy, con equipo, licencias y contratos ya instalados, de modo que la revisión parte de un expediente existente y no de un plan por construir. La operación es directa con el dueño y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo. La identidad y la ubicación exacta se entregan al firmar el acuerdo de confidencialidad. No hay documentos adjuntos en este primer mensaje.",
      "¿Una ficha de una página sobre el activo entra en su revisión de este trimestre? Con un sí o un no basta.",
    ],
  },
  SOVEREIGN: {
    door: "SOVEREIGN",
    language: "es",
    subject: "Activo hotelero en operación, Pacífico mexicano — acercamiento privado",
    paragraphs: [
      "Estimado {name}:",
      "{verifiedFact}",
      "Representamos al propietario de un activo hotelero integrado en operación en el Pacífico mexicano: equipo, licencias y contratos operativos ya existentes. No hay proceso abierto: compartimos el activo en privado con un grupo corto de compradores institucionales antes de decidir si se abre uno. La identidad y la ubicación exacta se entregan al firmar el acuerdo de confidencialidad. No hay documentos adjuntos en este primer mensaje, y no se comparte ninguna cifra económica por escrito en esta etapa.",
      "¿Tiene sentido una llamada de 20 minutos con su equipo de bienes raíces? Un sí o un no es suficiente.",
    ],
  },
};

/**
 * Sin puerta asignada no se elige un mensaje nuevo: se usa el más genérico del
 * documento. La propuesta pierde los 15 puntos de puerta y el operador la edita
 * o la rechaza; la calidad se ve en la pantalla antes de aprobar.
 */
export const NEUTRAL_TEMPLATE: OutreachTemplate = {
  ...DOOR_TEMPLATES.PATIENT_CAPITAL,
  door: null,
};

const UNSUBSCRIBE_LINE: Record<"en" | "es", string> = {
  en: 'If you would rather not hear from us again, reply "baja" and we will not write again.',
  es: 'Si no desea recibir más mensajes de nuestra parte, responda "baja" y no volvemos a escribir.',
};

/** Regex de buzón. No valida entregabilidad: eso es trabajo del proveedor. */
const EMAIL_RE = /^[^\s@,;:<>()[\]\\]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function isDoor(value: string | null | undefined): value is Door {
  return typeof value === "string" && (DOORS as readonly string[]).includes(value);
}

export function pickTemplate(door: string | null | undefined): OutreachTemplate {
  return isDoor(door) ? DOOR_TEMPLATES[door] : NEUTRAL_TEMPLATE;
}

export interface QualitySignals {
  /** +30 — `nexus_prospects.email_status = 'verified'`. */
  emailVerified: boolean;
  /** +20 — persona identificada con cargo publicado. */
  personWithRole: boolean;
  /** +20 — empresa con URL de fuente y título o editor citables. */
  companyWithSource: boolean;
  /** +15 — puerta asignada (sin ella se usa la plantilla neutra). */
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
  /** Firma al pie. Por defecto la del documento. */
  signature?: string;
}

export interface ComposedProposal {
  channel: OutreachChannel;
  toEmail: string;
  subject: string;
  body: string;
  qualityScore: number;
  quality: QualityBreakdown;
  door: Door | null;
  language: "en" | "es";
  /** `true` si se usó la plantilla neutra por falta de puerta. */
  neutralTemplate: boolean;
}

export type ComposeFailure =
  /** Sin correo en la fila: la propuesta no se genera. */
  | "MISSING_EMAIL"
  /** El correo de la fila no tiene forma de buzón. */
  | "INVALID_EMAIL"
  /** Sólo `email` está implementado; el resto de canales no tiene emisor. */
  | "CHANNEL_NOT_IMPLEMENTED";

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

  const template = pickTemplate(prospect.door);
  const name = firstName(prospect.personName);
  const fact = buildVerifiedFact(prospect, template.language);
  const signature = (options.signature ?? DEFAULT_SIGNATURE).trim() || DEFAULT_SIGNATURE;

  const paragraphs: string[] = [];
  for (const paragraph of template.paragraphs) {
    // Sin fuente no hay hecho: el párrafo se omite, no se rellena con copy.
    if (paragraph.includes("{verifiedFact}") && !fact) continue;

    let text = paragraph;
    if (text.includes("{name}")) {
      // Sin nombre no se inventa uno: se saluda sin nombre.
      text = name
        ? text.replace("Hello {name},", `Hello ${name},`).replace("Estimado {name}:", `Estimado ${name}:`)
        : text.replace("Hello {name},", "Hello,").replace("Estimado {name}:", "Buen día:");
    }
    paragraphs.push(text.replace("{verifiedFact}", fact ?? ""));
  }

  const body = [...paragraphs, UNSUBSCRIBE_LINE[template.language], signature].join("\n\n");
  const quality = qualityBreakdown(prospect);

  return {
    ok: true,
    proposal: {
      channel,
      toEmail,
      subject: template.subject,
      body,
      qualityScore: quality.score,
      quality,
      door: template.door,
      language: template.language,
      neutralTemplate: template.door === null,
    },
  };
}
