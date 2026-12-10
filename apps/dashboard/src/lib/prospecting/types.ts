/**
 * Prospección — tipos del módulo.
 *
 * Este módulo es **autónomo**: no importa componentes de UI ni conoce el Deal
 * Pod. El pod sólo aporta contexto (`podId`) para agrupar y enlazar semillas.
 * Eso permite reutilizarlo desde el Portal de Hermes o Growth OS sin reescribir
 * la lógica: se importa el runner y se le pasa un `JobSpec` + la organización.
 */

export const DOORS = [
  "CONSOLIDATOR",
  "BROKER",
  "PATIENT_CAPITAL",
  "SOVEREIGN",
  "MX_FAMILY",
] as const;
export type Door = (typeof DOORS)[number];

/**
 * De dónde salió la puerta de una fila.
 *
 * La regla del módulo es que la **fuente manda**: la puerta se asigna por la
 * semántica de la fuente (`adv` = asesor registrado, `formd` = emisor
 * levantando capital, `directory` = agenda de un evento) y no por palabras del
 * texto. `TEXT_EVIDENCE` queda reservado a menciones literales y nunca sustituye
 * a lo que la fuente declara.
 */
export const DOOR_BASES = [
  /** `adv`: la oficina principal está en México o LATAM. */
  "SOURCE_ADDRESS_MX",
  /** `adv`: la oficina principal está fuera de México y LATAM. */
  "SOURCE_ADDRESS_OTHER",
  /** `adv`: el feed no publica país determinable; no se supone México. */
  "SOURCE_ADDRESS_UNKNOWN",
  /** `formd`: emisor que acaba de abrir una oferta privada de capital. */
  "SOURCE_FUNDRAISING",
  /** `directory`: puerta que el job declara para ese evento/directorio. */
  "SOURCE_EVENT_DECLARED",
  /** La fuente asigna puerta por su semántica, sin base más específica. */
  "SOURCE_SEMANTICS",
  /** Excepción por emisor declarada en el job (lista blanca con puerta). */
  "JOB_ISSUER_RULE",
  /** La fuente no asigna puerta a esta fila (y no se infiere del texto). */
  "SOURCE_NO_DOOR",
  /** Mención literal en el texto: pista, nunca autoridad de la fuente. */
  "TEXT_EVIDENCE",
  /** Sin evidencia de ningún tipo. */
  "NONE",
] as const;
export type DoorBasis = (typeof DOOR_BASES)[number];

export const SOURCE_TYPES = [
  "press",
  "corporate",
  "sec",
  "formd",
  "adv",
  "directory",
  "search",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const SCHEDULES = ["MANUAL", "HOURLY", "DAILY", "WEEKLY"] as const;
export type Schedule = (typeof SCHEDULES)[number];

/**
 * Región **del activo**, no del prospecto.
 *
 * La declara el operador en el job porque es un hecho del expediente (dónde está
 * el inmueble), no algo que se deduzca del domicilio de quien va a leer el
 * mensaje. Un comprador de Florida no convierte un activo del Pacífico en un
 * activo del Caribe. Sin declaración, `null`: el copy usa el gancho neutro.
 */
export const ASSET_REGIONS = ["pacifico", "caribe"] as const;
export type AssetRegion = (typeof ASSET_REGIONS)[number];

/**
 * Términos canónicos de patrimonio familiar y capital privado.
 *
 * No se aplican solos: se copian al `spec` del job (`rules.sourceRelevance`) cuando
 * el operador quiere que un registro regulatorio masivo (Form ADV, Form D) deje
 * pasar sólo lo que encaja con el mandato. Así el criterio es auditable en el job
 * y el colector sigue sin decidir relevancia de negocio.
 */
export const FAMILY_CAPITAL_TERMS = [
  "family office",
  "family wealth",
  "private capital",
  "private equity",
  "wealth management",
  "multi-family",
  "endowment",
] as const;

export const JOB_STATUSES = ["QUEUED", "RUNNING", "DONE", "FAILED", "PAUSED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const PROSPECT_STATUSES = ["NEW", "APPROVED", "REJECTED", "CONTACTED"] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

/** Excepción por emisor declarada en el job (lista blanca o exclusión). */
export interface IssuerException {
  /**
   * Fragmento del nombre del emisor. Se compara sin acentos, sin mayúsculas y
   * por palabra completa: `"diamondrock"` coincide con «DiamondRock Hospitality
   * Co» y no con «Diamondrockville».
   */
  match: string;
  /** Motivo, obligatorio y visible: se copia a la evidencia de la fila. */
  reason: string;
  /**
   * Puerta que el operador declara para ese emisor, opcional.
   *
   * Es la vía declarada para que un emisor entre con puerta sin depender de una
   * mención literal en el texto (útil en `sec`, donde el 8-K nunca la dirá). Sólo
   * se aplica si la fuente no asignó ninguna: la semántica de la fuente manda.
   */
  door?: Door;
}

/** Reglas duras del job: qué entra y qué se descarta. */
export interface ProspectRules {
  /** Confianza mínima (0–100). */
  minConfidence: number;
  /** Edad máxima de la fuente en días. 0 = sin límite. */
  maxAgeDays: number;
  /** Si es true, sólo entran prospectos con correo literal en la fuente. */
  requireEmail: boolean;
  /** Dominios que nunca se recolectan (p. ej. linkedin.com). */
  excludeDomains: string[];
  /** Palabras que descalifican un candidato (p. ej. "becario"). */
  excludeKeywords: string[];
  /**
   * Términos de relevancia **por fuente**, declarados en el job.
   *
   * Un candidato de esa fuente debe contener al menos uno de los términos en su
   * nombre o en su texto; si no, se descarta. Sirve para que un registro
   * regulatorio masivo (Form ADV, Form D) no llene la bandeja con bancos,
   * prestamistas o nóminas: la lista de lo que sí es patrimonio familiar o
   * capital privado la decide el operador en el job, no el colector.
   *
   * Ejemplo: `{ adv: ["family office", "family wealth", "private capital"] }`.
   */
  sourceRelevance: Partial<Record<SourceType, string[]>>;
  /**
   * Puerta que el operador declara para un evento o directorio concreto:
   * `{ "https://www.alisconference.com/program": "CONSOLIDATOR" }`.
   *
   * Sólo aplica a la fuente `directory`. Si el evento no está declarado, sus
   * filas entran sin puerta (`null`): la agenda de un congreso mezcla asesores,
   * operadores y compradores, y adivinarla por el texto era exactamente el error
   * que este campo cierra.
   */
  targetDoors: Record<string, Door>;
  /**
   * Lista blanca de emisores que sí entran aunque la regla general del encargo
   * los excluya (p. ej. un REIT hotelero cotizado con mandato de compra). La
   * excepción la declara el operador en el job, con motivo, y queda auditable.
   */
  issuerAllowlist: IssuerException[];
  /** Exclusiones declaradas por el operador; el motivo se copia a `reject_reason`. */
  issuerBlocklist: IssuerException[];
}

/** Job normalizado. Es el contrato que consume el runner. */
export interface JobSpec {
  query: string;
  doors: Door[];
  sources: SourceType[];
  /** URLs objetivo (webs corporativas, prensa concreta, etc.). */
  targetUrls: string[];
  keywords: string[];
  rules: ProspectRules;
  /** Tope de candidatos por fuente y corrida (controla costo y latencia). */
  maxItemsPerSource: number;
  /**
   * Región del activo que el job sirve, si el operador la declara.
   *
   * Opcional a propósito: los jobs existentes no la traen y su copy cae al
   * gancho neutro (sin nombrar costa). No se infiere del país del prospecto.
   */
  region?: AssetRegion | null;
}

export const DEFAULT_RULES: ProspectRules = {
  minConfidence: 50,
  maxAgeDays: 30,
  requireEmail: false,
  excludeDomains: ["linkedin.com", "facebook.com", "instagram.com", "twitter.com", "x.com"],
  excludeKeywords: [],
  sourceRelevance: {},
  targetDoors: {},
  issuerAllowlist: [],
  issuerBlocklist: [],
};

export const DEFAULT_SPEC: JobSpec = {
  query: "",
  doors: [],
  sources: ["press", "corporate"],
  targetUrls: [],
  keywords: [],
  rules: DEFAULT_RULES,
  maxItemsPerSource: 8,
  region: null,
};

/** Candidato crudo, antes de extracción. */
export interface RawCandidate {
  sourceType: SourceType;
  sourceUrl: string;
  sourceTitle: string | null;
  publisher?: string | null;
  /**
   * Empresa cuando la fuente la publica como campo propio y no debe confundirse
   * con `publisher` (p. ej. un feed regulatorio cuyo editor es la SEC).
   * Sólo se usa si el extractor no obtiene una empresa del texto.
   */
  company?: string | null;
  /** ISO date si la fuente la publica. */
  publishedAt?: string | null;
  /** Texto ya limpio (puede venir vacío: hay fuentes que sólo permiten titular). */
  text?: string;
  /** Nota de por qué no hay texto (p. ej. "feed sin cuerpo"). */
  note?: string;
  /**
   * Puerta que asigna **la fuente por su semántica**, no el texto.
   *
   *  - `door` ausente (`undefined`): la fuente no opina y el texto puede aportar
   *    evidencia literal (sólo en fuentes de tipo `EVIDENCE`, ver `doors.ts`).
   *  - `door: null`: la fuente declara que esa fila no tiene puerta y **no** se
   *    infiere ninguna del texto.
   *  - `door: "MX_FAMILY"`: la fuente la determina por un hecho propio
   *    (domicilio, tipo de registro, evento declarado en el job).
   */
  door?: Door | null;
  doorBasis?: DoorBasis;
  /**
   * País de la oficina principal, sólo cuando la fuente lo publica como campo
   * (hoy `adv`: `MainAddr Cntry`). Decide el idioma del copy; nunca la región
   * del activo. Ausente = la fuente no lo dice, no se deduce.
   */
  country?: string | null;
  /** Estado/provincia de la oficina principal (`adv` y `formd`). Sólo idioma. */
  state?: string | null;
}

/** Resultado de extracción sobre un candidato. */
export interface ExtractedCandidate {
  company: string | null;
  personName: string | null;
  role: string | null;
  email: string | null;
  door: Door | null;
  /** Quién decidió la puerta: la fuente o una mención literal del texto. */
  doorBasis: DoorBasis;
  confidence: number;
  extraction: "llm" | "regex" | "feed";
  evidence: string[];
}

export interface SourceResult {
  source: SourceType;
  candidates: RawCandidate[];
  /** Motivo honesto cuando la fuente no devuelve nada. */
  warning?: string;
  ms: number;
}

export interface RunSummary {
  jobId: string;
  status: JobStatus;
  candidates: number;
  extracted: number;
  inserted: number;
  skipped: number;
  /** Conteo por motivo: edad, dominio/palabra excluida, sin correo, confianza, duplicado, error. */
  skipReasons: Record<string, number>;
  warnings: string[];
  perSource: Array<{ source: SourceType; found: number; warning?: string; ms: number }>;
  ms: number;
  /** Salud registrada de la corrida (diagnóstico + ajuste). Ver `health.ts`. */
  health?: import("./health").JobHealth;
}

/** Fila de `nexus_prospects` tal como la devuelve la API. */
export interface ProspectRow {
  id: string;
  jobId: string | null;
  podId: string | null;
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
  publishedAt: string | null;
  fetchedAt: string;
  confidence: number;
  extraction: string;
  status: string;
  linkId: string | null;
  createdAt: string;
}
