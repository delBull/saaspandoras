/**
 * 🎛️ Matriz de copy adaptado — audiencia × región × idioma × momento
 *
 * Una sola plantilla no alcanza: un family office de Austin, un consolidado
 * hotelero de Madrid y una oficina de familia de Monterrey no leen el mismo
 * mensaje, y el mismo activo no se presenta igual si está en el Pacífico
 * mexicano o en la Riviera Maya. Este módulo es la matriz completa en código.
 *
 * Reglas de diseño (no negociables):
 *  - **Cada celda aporta cinco piezas**: apertura, gancho regional, prueba de que
 *    se leyó la fuente, cierre y firma. No hay copy fuera de estas piezas. La
 *    matriz se compone de tablas declaradas (no de `if` desperdigados) y se
 *    materializa entera en `COPY_MATRIX`, así que se puede auditar celda a celda.
 *  - **La región es del activo, no del prospecto.** La declara el operador en el
 *    job (`spec.region`). Un comprador de Florida no vuelve caribeño un activo
 *    del Pacífico. Sin declaración → celda neutra, que no nombra costa.
 *  - **El idioma es del prospecto**: inglés para US/CA, español para MX/LATAM
 *    (por nombre o código ISO). Sin país determinable, manda la puerta; sin
 *    puerta, inglés (igual que la plantilla neutra del documento).
 *  - **En redes la matriz decide, no redacta**: `socialCopy()` expone idioma,
 *    región, ángulo y cierre para X e Instagram; el texto lo escribe el modelo o
 *    el calendario. `regionConflicts()` impide que una pieza del Pacífico nombre
 *    el Caribe.
 *  - **El momento nunca se adivina.** `first_contact` es el único que se genera
 *    solo; `follow_up` y `replied` sólo existen si el operador los pide.
 *  - **Anti-repetición por lote y por organización**: si dos propuestas del mismo
 *    tenant usan la misma apertura, la segunda toma la siguiente variante de la
 *    lista (`createVariantTracker`). Es memoria de lote, no estado global.
 *  - **Lista cerrada de términos** (`FORBIDDEN_COPY_TERMS`): nada de precio,
 *    rendimiento, plusvalía, fraccionada, fideicomiso, NOM-151, noches, renta,
 *    invierte ni garantizado. Sin emojis. Máximo un CTA por mensaje.
 *
 * Lo que este módulo **no** hace: no redacta con LLM, no envía, no decide a quién
 * escribir y no inventa datos del activo. Las únicas variables que entran son las
 * de la fila (`{name}`, `{verifiedFact}`).
 */

import { LATAM_COUNTRIES } from "@/lib/prospecting/doors";
import type { AssetRegion, Door } from "@/lib/prospecting/types";

// ─── vocabulario ─────────────────────────────────────────────────────────────

/** A quién le habla el mensaje. Se deriva de la puerta, no del cargo. */
export const AUDIENCES = ["fund", "family_office", "hotel_consolidator", "broker"] as const;
export type Audience = (typeof AUDIENCES)[number];

/**
 * Región. `pacifico` y `caribe` son regiones del activo; `neutral` es la celda
 * honesta para cuando nadie la declaró: no nombra costa ni promete cercanía.
 */
export const REGIONS = ["pacifico", "caribe", "neutral"] as const;
export type Region = AssetRegion | "neutral";

export const LANGUAGES = ["en", "es"] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * Momento del mensaje.
 *  - `first_contact`: único que se compone sin que nadie lo pida.
 *  - `follow_up`: sólo si el operador lo pide; nunca automático.
 *  - `replied`: respuesta a alguien que ya contestó.
 */
export const MOMENTS = ["first_contact", "follow_up", "replied"] as const;
export type Moment = (typeof MOMENTS)[number];

/** Firma por defecto del documento. Un tenant puede sustituirla. */
export const DEFAULT_SIGNATURE = "Equipo de S'Narai";

/**
 * Términos que invalidan una pieza completa si aparecen.
 *
 * La lista dura del documento está en español; se añade el espejo inglés de los
 * mismos conceptos para que el copy en inglés no cuele la misma promesa con otra
 * palabra. Deliberadamente fuera: «return» y «trust», que en inglés corriente
 * aparecen sin hablar de rendimiento ni de estructura jurídica.
 */
export const FORBIDDEN_COPY_TERMS = [
  // lista dura del documento
  "precio",
  "rendimiento",
  "plusvalía",
  "plusvalia",
  "fraccionada",
  "fraccionado",
  "fideicomiso",
  "nom-151",
  "nom 151",
  "noches",
  "renta",
  "invierte",
  "garantizado",
  "garantizada",
  // espejo en inglés de los mismos conceptos
  "price",
  "yield",
  "guaranteed",
  "fractional",
  "nights",
  "rental",
  "invest",
  "appreciation",
] as const;

/** Cuenta de apariciones de términos prohibidos (sin acentos ni mayúsculas). */
export function findForbiddenTerms(text: string): string[] {
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return FORBIDDEN_COPY_TERMS.filter((term) =>
    normalized.includes(
      term
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase(),
    ),
  );
}

// ─── piezas ──────────────────────────────────────────────────────────────────

/**
 * Apertura. Dos formas explícitas en vez de un hueco que se recorta a mano: sin
 * nombre verificado no se inventa uno y el saludo no queda a medias.
 */
export interface Opening {
  withName: string;
  withoutName: string;
}

/**
 * Aperturas por idioma y momento. El orden de la lista **es** el orden de la
 * rotación anti-repetición.
 */
const OPENINGS: Record<Language, Record<Moment, Opening[]>> = {
  en: {
    first_contact: [
      { withName: "Hello {name},", withoutName: "Hello," },
      {
        withName: "Hello {name} — one note, no attachments.",
        withoutName: "Hello — one note, no attachments.",
      },
      {
        withName: "Hello {name}, a single question and then silence.",
        withoutName: "Hello, a single question and then silence.",
      },
    ],
    follow_up: [
      {
        withName: "Hello {name}, following up once on the note I sent earlier.",
        withoutName: "Hello, following up once on the note I sent earlier.",
      },
      {
        withName: "Hello {name}, one last line from us on this.",
        withoutName: "Hello, one last line from us on this.",
      },
    ],
    replied: [
      {
        withName: "Hello {name}, thank you for coming back on this.",
        withoutName: "Hello, thank you for coming back on this.",
      },
      {
        withName: "Hello {name}, good to hear from you. Here is where things stand.",
        withoutName: "Hello, good to hear from you. Here is where things stand.",
      },
    ],
  },
  es: {
    first_contact: [
      { withName: "Estimado {name}:", withoutName: "Buen día:" },
      {
        withName: "Estimado {name}: una nota breve, sin adjuntos.",
        withoutName: "Buen día: una nota breve, sin adjuntos.",
      },
      {
        withName: "Estimado {name}: una sola pregunta y nada más.",
        withoutName: "Buen día: una sola pregunta y nada más.",
      },
    ],
    follow_up: [
      {
        withName: "Estimado {name}: retomo una sola vez la nota que envié antes.",
        withoutName: "Buen día: retomo una sola vez la nota que envié antes.",
      },
      {
        withName: "Estimado {name}: última línea de nuestra parte sobre este tema.",
        withoutName: "Buen día: última línea de nuestra parte sobre este tema.",
      },
    ],
    replied: [
      {
        withName: "Estimado {name}: gracias por responder.",
        withoutName: "Buen día: gracias por responder.",
      },
      {
        withName: "Estimado {name}: con gusto retomo. Este es el punto en el que estamos.",
        withoutName: "Buen día: con gusto retomo. Este es el punto en el que estamos.",
      },
    ],
  },
};

/**
 * Prueba de que se leyó la fuente. `{verifiedFact}` lo llena el composer **sólo**
 * con columnas de la fila; si no alcanza para citar, el párrafo se omite entero.
 */
const SOURCE_PROOF: Record<Language, string> = {
  en: "We start from something you published yourself: {verifiedFact}",
  es: "Partimos de algo que usted publicó: {verifiedFact}",
};

/**
 * Gancho regional. Cambia con la región **y** con el tipo de lector: a capital de
 * largo plazo se le habla de demanda de segunda residencia y retiro; a un
 * operador o a un asesor, de la base de compradores de esa costa.
 */
type HookGroup = "investor" | "operator";

const REGION_HOOKS: Record<HookGroup, Record<Region, Record<Language, string>>> = {
  investor: {
    pacifico: {
      en: "The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — a second-residence and retirement market whose buyers arrive on a short flight from Texas, California and Arizona.",
      es: "El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, un mercado de segunda residencia y retiro cuyos compradores llegan en un vuelo corto desde Texas, California y Arizona.",
    },
    caribe: {
      en: "The asset stands on the Riviera Maya, on Mexico's Caribbean coast: the market Florida and the wider US east coast already work in, one short flight from Miami.",
      es: "El activo está en la Riviera Maya, en el Caribe mexicano: el mercado en el que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.",
    },
    neutral: {
      en: "The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.",
      es: "El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.",
    },
  },
  operator: {
    pacifico: {
      en: "The asset stands on Mexico's Pacific coast — Cabo, Bucerías, Bahía de Banderas, Nayarit — with its buyer base a short flight away in Texas, California and Arizona, and a second-residence and retirement market behind it.",
      es: "El activo está en el Pacífico mexicano —Cabo, Bucerías, Bahía de Banderas, Nayarit—, con su base de compradores a un vuelo corto en Texas, California y Arizona y un mercado de segunda residencia y retiro detrás.",
    },
    caribe: {
      en: "The asset stands on the Riviera Maya, on Mexico's Caribbean coast, where the buyer base is the one Florida and the US east coast already work in, one short flight from Miami.",
      es: "El activo está en la Riviera Maya, en el Caribe mexicano, donde la base de compradores es la que Florida y la costa este de Estados Unidos ya trabajan, a un vuelo corto de Miami.",
    },
    neutral: {
      en: "The asset stands in Mexico. The region is not named here: it travels with the one-page note, before anything that identifies the property.",
      es: "El activo está en México. La región no se nombra aquí: viaja con la ficha de una página, antes de cualquier dato que identifique la propiedad.",
    },
  },
};

/** Mandato: la parte que cambia con la audiencia. Nunca cifras ni estructura. */
const MANDATE: Record<Audience, Record<Language, string>> = {
  fund: {
    en: "The mandate is owner-direct and off-market, and the asset is shared privately with a short list of long-term holders before anything opens.",
    es: "La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de tenedores de largo plazo antes de abrir cualquier proceso.",
  },
  family_office: {
    en: "The mandate is owner-direct and off-market, and the asset is shared privately with a short list of offices that hold hospitality directly, before anything opens.",
    es: "La operación es directa con el propietario y fuera de mercado: el activo se comparte en privado con un grupo corto de oficinas que mantienen hotelería de forma directa, antes de abrir cualquier proceso.",
  },
  hotel_consolidator: {
    en: "The mandate is owner-direct and off-market: no process is open, and nothing that identifies the asset is published.",
    es: "La operación es directa con el propietario y fuera de mercado: no hay proceso abierto y no se publica nada que identifique el activo.",
  },
  broker: {
    en: "The mandate is owner-direct and off-market, and before anything opens it is shown to a small number of advisers who cover this segment.",
    es: "La operación es directa con el propietario y fuera de mercado; antes de abrir cualquier proceso se muestra a un número corto de asesores que cubren este segmento.",
  },
};

/** Cierre: un solo CTA por momento. Es lo último que se pide. */
const CLOSING_CTA: Record<Moment, Record<Language, string>> = {
  first_contact: {
    en: 'Does a profile like that fit what you are reviewing now? A one-line yes or no is enough, and "not our segment" closes the loop just as well.',
    es: "¿Un perfil así entra en lo que están revisando hoy? Con un sí o un no basta; «no es nuestro segmento» también cierra el tema.",
  },
  follow_up: {
    en: "A one-line answer either way closes this for good: yes and the one-page note follows, no and we do not write again.",
    es: "Una línea en cualquier sentido cierra el tema: con un sí envío la ficha de una página; con un no, no volvemos a escribir.",
  },
  replied: {
    en: "The next step is a one-page note, and a confidentiality agreement before any identifying detail. Say the word and I will send it.",
    es: "El siguiente paso es una ficha de una página y un acuerdo de confidencialidad antes de cualquier dato identificativo. Dígame y se la envío.",
  },
};

/** Cómo se nombra la región en el asunto. `neutral` no nombra costa. */
const REGION_WORD: Record<Region, Record<Language, string>> = {
  pacifico: { en: "Pacific Mexico", es: "Pacífico mexicano" },
  caribe: { en: "Riviera Maya", es: "Riviera Maya" },
  neutral: { en: "Mexico", es: "México" },
};

/** Asunto base: cambia con audiencia e idioma; `{region}` lo resuelve la celda. */
const SUBJECT_BASE: Record<Audience, Record<Language, string>> = {
  fund: {
    en: "Single-asset hospitality asset, {region} — owner direct",
    es: "Activo hotelero de un solo inmueble, {region} — trato directo con el propietario",
  },
  family_office: {
    en: "Single-asset hospitality property, {region} — owner direct",
    es: "Activo hotelero en operación, {region} — sin proceso abierto",
  },
  hotel_consolidator: {
    en: "Operating resort, {region} — owner direct",
    es: "Hotel en operación, {region} — sin proceso abierto",
  },
  broker: {
    en: "Owner-direct hospitality mandate, {region} — first look",
    es: "Mandato hotelero directo con el propietario, {region} — primera revisión",
  },
};

/** Prefijo del asunto por momento: el seguimiento y la respuesta se anuncian. */
const SUBJECT_PREFIX: Record<Moment, Record<Language, string>> = {
  first_contact: { en: "", es: "" },
  follow_up: { en: "Second and last note — ", es: "Segunda y última nota — " },
  replied: { en: "Re: ", es: "Re: " },
};

/** Qué grupo de gancho usa cada audiencia. */
const HOOK_GROUP: Record<Audience, HookGroup> = {
  fund: "investor",
  family_office: "investor",
  hotel_consolidator: "operator",
  broker: "operator",
};

/**
 * Puerta → audiencia. `SOVEREIGN` (fondos soberanos y multilaterales) comparte la
 * celda de `fund`: la lista de audiencias de este módulo tiene cuatro entradas y
 * no se inventa una quinta para un caso que hoy no tiene destinatario.
 * Sin puerta se usa `fund`, el mensaje más genérico del documento.
 */
export const DOOR_AUDIENCE: Record<Door, Audience> = {
  PATIENT_CAPITAL: "fund",
  SOVEREIGN: "fund",
  MX_FAMILY: "family_office",
  CONSOLIDATOR: "hotel_consolidator",
  BROKER: "broker",
};

/** Puerta por la que cada audiencia se reconoce. Sólo para documentación y UI. */
export const AUDIENCE_LABEL: Record<Audience, string> = {
  fund: "fondo / capital de largo plazo",
  family_office: "family office",
  hotel_consolidator: "consolidador hotelero",
  broker: "broker / asesor del segmento",
};

// ─── celdas ──────────────────────────────────────────────────────────────────

export interface CopyCell {
  /** `<audiencia>.<región>.<idioma>.<momento>`; es lo que se guarda en `payload.variant`. */
  id: string;
  audience: Audience;
  region: Region;
  language: Language;
  moment: Moment;
  subject: string;
  /** Variantes ordenadas de apertura. La primera libre del lote es la que se usa. */
  openings: Opening[];
  /** Gancho regional. */
  regionHook: string;
  /** Prueba de fuente; contiene `{verifiedFact}`. */
  sourceProof: string;
  /** Mandato de la audiencia + CTA del momento. */
  closing: string;
  /** Firma por defecto de la celda; `ComposeOptions.signature` la sustituye. */
  signature: string;
}

/** Id estable de una celda. */
export function cellId(parts: {
  audience: Audience;
  region: Region;
  language: Language;
  moment: Moment;
}): string {
  return `${parts.audience}.${parts.region}.${parts.language}.${parts.moment}`;
}

/**
 * Acceso a tabla con llave exhaustiva. Si falta una pieza se **lanza**: preferible
 * un error visible a un mensaje con un hueco silencioso.
 */
function pick<K extends string, V>(table: Record<K, V>, key: K, what: string): V {
  const value = table[key];
  if (value === undefined) throw new Error(`NOT_CONFIGURED: falta ${what} para "${key}"`);
  return value;
}

function subjectFor(audience: Audience, region: Region, language: Language, moment: Moment): string {
  const base = pick(pick(SUBJECT_BASE, audience, "asunto"), language, "asunto").replace(
    "{region}",
    pick(pick(REGION_WORD, region, "región"), language, "región"),
  );
  const prefix = pick(pick(SUBJECT_PREFIX, moment, "prefijo de asunto"), language, "prefijo");
  return `${prefix}${base}`;
}

function buildMatrix(): Record<string, CopyCell> {
  const matrix: Record<string, CopyCell> = {};
  for (const audience of AUDIENCES) {
    for (const region of REGIONS) {
      for (const language of LANGUAGES) {
        for (const moment of MOMENTS) {
          const id = cellId({ audience, region, language, moment });
          matrix[id] = {
            id,
            audience,
            region,
            language,
            moment,
            subject: subjectFor(audience, region, language, moment),
            openings: pick(pick(OPENINGS, language, "aperturas"), moment, "aperturas"),
            regionHook: pick(
              pick(pick(REGION_HOOKS, HOOK_GROUP[audience], "ganchos"), region, "ganchos"),
              language,
              "ganchos",
            ),
            sourceProof: pick(SOURCE_PROOF, language, "prueba de fuente"),
            closing: `${pick(pick(MANDATE, audience, "mandato"), language, "mandato")} ${pick(
              pick(CLOSING_CTA, moment, "cierre"),
              language,
              "cierre",
            )}`,
            signature: DEFAULT_SIGNATURE,
          };
        }
      }
    }
  }
  return matrix;
}

/**
 * La matriz completa: 4 audiencias × 3 regiones × 2 idiomas × 3 momentos = 72
 * celdas. Es la única fuente de copy del outreach.
 */
export const COPY_MATRIX: Record<string, CopyCell> = buildMatrix();

/** Celda de una combinación. Lanza si la combinación no existe (no inventa). */
export function cellFor(
  audience: Audience,
  region: Region,
  language: Language,
  moment: Moment,
): CopyCell {
  return pick(COPY_MATRIX, cellId({ audience, region, language, moment }), "celda");
}

// ─── resolución de la celda por datos de la fila ─────────────────────────────

export function isAudience(value: unknown): value is Audience {
  return typeof value === "string" && (AUDIENCES as readonly string[]).includes(value);
}

export function isRegion(value: unknown): value is Region {
  return typeof value === "string" && (REGIONS as readonly string[]).includes(value);
}

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "es";
}

export function isMoment(value: unknown): value is Moment {
  return typeof value === "string" && (MOMENTS as readonly string[]).includes(value);
}

/**
 * Momento pedido por el operador. Un valor inválido **cae al primer contacto**:
 * el default es el camino que no finge una conversación previa.
 */
export function resolveMoment(value: unknown): { moment: Moment; source: "default" | "operator" } {
  return isMoment(value) ? { moment: value, source: "operator" } : { moment: "first_contact", source: "default" };
}

const NORTH_AMERICA_ENGLISH = [
  "united states",
  "united states of america",
  "usa",
  "u.s.",
  "u.s.a.",
  "us",
  "canada",
  "ca",
  "can",
  // El feed ADV y los formularios locales no siempre publican el nombre en inglés.
  "estados unidos",
  "estados unidos de america",
  "canadá",
] as const;

/** Códigos ISO que no aparecen escritos en el feed pero sí en formularios. */
const COUNTRY_CODES: Record<string, "en" | "es"> = {
  us: "en",
  usa: "en",
  ca: "en",
  can: "en",
  mx: "es",
  mex: "es",
  ar: "es",
  bo: "es",
  br: "es",
  cl: "es",
  co: "es",
  cr: "es",
  cu: "es",
  do: "es",
  ec: "es",
  sv: "es",
  gt: "es",
  hn: "es",
  ni: "es",
  pa: "es",
  py: "es",
  pe: "es",
  pr: "es",
  uy: "es",
  ve: "es",
};

/** Nombres de México que publica el feed, además de la lista LATAM. */
const MEXICO_NAMES = [
  "mexico",
  "méxico",
  "estados unidos mexicanos",
  "united mexican states",
] as const;

/** Códigos de estado/provincia que sólo existen en México. */
const MX_STATE_CODES = new Set(["MX", "MEX", "DF", "CDMX"]);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Idioma por defecto de cada puerta, cuando el país no dice nada. */
const DOOR_LANGUAGE: Record<Door, Language> = {
  MX_FAMILY: "es",
  SOVEREIGN: "es",
  PATIENT_CAPITAL: "en",
  CONSOLIDATOR: "en",
  BROKER: "en",
};

export interface LanguageResolution {
  language: Language;
  source: "row" | "country" | "door" | "default";
}

/**
 * Idioma del mensaje.
 *
 * Orden: idioma declarado en la fila → país (US/CA inglés, MX/LATAM español) →
 * puerta (`MX_FAMILY`/`SOVEREIGN` español, el resto inglés) → inglés, que es el
 * default del documento. El estado sólo decide cuando es un código que existe
 * únicamente en México: `TX` sin país no autoriza a suponer nada.
 */
export function resolveLanguage(input: {
  language?: string | null;
  country?: string | null;
  state?: string | null;
  door?: Door | null;
}): LanguageResolution {
  if (isLanguage(input.language)) return { language: input.language, source: "row" };

  const country = normalize(input.country ?? "");
  if (country) {
    const code = COUNTRY_CODES[country];
    if (code) return { language: code, source: "country" };
    if ((NORTH_AMERICA_ENGLISH as readonly string[]).includes(country)) {
      return { language: "en", source: "country" };
    }
    if (
      LATAM_COUNTRIES.includes(country as (typeof LATAM_COUNTRIES)[number]) ||
      MEXICO_NAMES.includes(country as (typeof MEXICO_NAMES)[number])
    ) {
      return { language: "es", source: "country" };
    }
  }

  const state = (input.state ?? "").trim().toUpperCase();
  if (!country && state && MX_STATE_CODES.has(state)) return { language: "es", source: "country" };

  if (input.door) {
    const language = DOOR_LANGUAGE[input.door];
    if (language) return { language, source: "door" };
  }
  return { language: "en", source: "default" };
}

export interface RegionResolution {
  region: Region;
  source: "row" | "job" | "default";
}

/**
 * Región del **activo**.
 *
 * Orden: lo que declare la fila (cuando el colector lo sepa) → lo que declare el
 * job → neutro. Un valor no reconocido no se adivina: se ignora y se reporta
 * `default`. La geografía del prospecto nunca decide esta pieza.
 */
export function resolveRegion(input: {
  rowRegion?: string | null;
  jobRegion?: string | null;
}): RegionResolution {
  if (isRegion(input.rowRegion)) return { region: input.rowRegion, source: "row" };
  if (isRegion(input.jobRegion)) return { region: input.jobRegion, source: "job" };
  return { region: "neutral", source: "default" };
}

/** Puerta → audiencia. Sin puerta, la más genérica y `doorAssigned: false`. */
export function resolveAudience(door: Door | null): {
  audience: Audience;
  doorAssigned: boolean;
} {
  if (!door) return { audience: "fund", doorAssigned: false };
  return { audience: DOOR_AUDIENCE[door] ?? "fund", doorAssigned: true };
}

// ─── anti-repetición ─────────────────────────────────────────────────────────

export interface OpeningChoice {
  /** Índice dentro de `cell.openings`. */
  index: number;
  /** `true` si todas las aperturas de la lista ya se usaron en el lote. */
  reused: boolean;
}

/**
 * Primera apertura libre para una organización.
 *
 * El criterio es textual: dos aperturas iguales se leen igual, aunque vengan de
 * celdas distintas (mismo idioma y momento, distinta audiencia). Si la lista se
 * agota, se repite la última y se marca `reused: true` — nunca se inventa texto.
 */
export function firstFreeOpening(
  openings: Opening[],
  used: ReadonlySet<string>,
): OpeningChoice {
  for (let index = 0; index < openings.length; index += 1) {
    const opening = openings[index];
    if (opening && !used.has(opening.withName)) return { index, reused: false };
  }
  return { index: Math.max(0, openings.length - 1), reused: true };
}

export interface VariantTracker {
  /**
   * Elige la apertura de la celda para esa organización y la marca como usada.
   * La memoria vive en el tracker, no en el módulo: un proceso de cron distinto
   * no hereda el lote de otro.
   */
  pick(org: string, cell: CopyCell): OpeningChoice;
}

/** Memoria de lote: aperturas ya usadas, por organización. */
export function createVariantTracker(): VariantTracker {
  const used = new Map<string, Set<string>>();
  return {
    pick(org: string, cell: CopyCell): OpeningChoice {
      const key = org.trim() || "—";
      let set = used.get(key);
      if (!set) {
        set = new Set<string>();
        used.set(key, set);
      }
      const choice = firstFreeOpening(cell.openings, set);
      const chosen = cell.openings[choice.index];
      if (chosen) set.add(chosen.withName);
      return choice;
    },
  };
}

// ─── copy de redes (matriz aplicada a lo que no es correo) ───────────────────

/**
 * Piezas de la matriz que sí caben en una red social.
 *
 * Un post de X o un caption de Instagram no admite el cuerpo de 90–130 palabras
 * del correo: lo que se hereda es **la decisión**, no el párrafo. Este contrato
 * expone las tres decisiones que el generador necesita —idioma, nombre de la
 * región y ángulo— más la regla de cierre y la lista dura. El texto lo escribe
 * el modelo o el calendario editorial; la matriz no se copia dentro.
 */
export interface SocialCopy {
  language: Language;
  region: Region;
  /** Cómo se nombra la región en una red (`Pacific Mexico`, `México`…). */
  regionWord: string;
  /** Qué geografía puede nombrar y cuál no. Va al prompt, no al texto final. */
  angle: string;
  /** Regla de cierre: un solo CTA, sin muletillas de folleto. */
  ctaRule: string;
  /** Lista cerrada de términos que invalidan la pieza. */
  forbidden: readonly string[];
}

const SOCIAL_ANGLE: Record<Region, Record<Language, string>> = {
  pacifico: {
    en: "Pacific Mexico (Cabo, Bucerías, Bahía de Banderas, Nayarit). Never name the Caribbean or the Riviera Maya.",
    es: "Pacífico mexicano (Cabo, Bucerías, Bahía de Banderas, Nayarit). No nombres el Caribe ni la Riviera Maya.",
  },
  caribe: {
    en: "Riviera Maya, on Mexico's Caribbean coast. Never name the Pacific coast, Cabo or Bucerías.",
    es: "Riviera Maya, Caribe mexicano. No nombres el Pacífico, Cabo ni Bucerías.",
  },
  neutral: {
    en: "Mexico, without naming a coast or a resort town.",
    es: "México, sin nombrar una costa ni un destino turístico.",
  },
};

const SOCIAL_CTA_RULE: Record<Language, string> = {
  en: 'At most one call to action, phrased as a real question. No "discover", "dive in", "in today\'s world" or "not just X, but Y".',
  es: "Como mucho una llamada a la acción, en forma de pregunta real. Nada de «descubre», «sumérgete», «en el mundo de» ni «no solo… sino».",
};

/**
 * Matriz aplicada a redes. El idioma y la región los declara quien genera (la
 * cuenta, el calendario o el job); sin declaración, la casa escribe en español
 * y la región queda neutra — nunca se deduce la costa del activo.
 */
export function socialCopy(input: {
  language?: string | null;
  region?: string | null;
}): SocialCopy {
  const language: Language = isLanguage(input.language) ? input.language : "es";
  const region: Region = isRegion(input.region) ? input.region : "neutral";
  return {
    language,
    region,
    regionWord: REGION_WORD[region][language],
    angle: SOCIAL_ANGLE[region][language],
    ctaRule: SOCIAL_CTA_RULE[language],
    forbidden: FORBIDDEN_COPY_TERMS,
  };
}

/**
 * Nombres que delatan la **otra** costa. La región es del activo: una pieza de
 * un activo del Pacífico no puede nombrar la Riviera Maya, aunque el lector
 * viva allí. Se comparan sin acentos ni mayúsculas.
 */
const REGION_MENTIONS: Record<"pacifico" | "caribe", readonly string[]> = {
  pacifico: [
    "pacifico",
    "pacific",
    "cabo",
    "bucerias",
    "bahia de banderas",
    "nayarit",
    "puerto vallarta",
    "sayulita",
    "punta mita",
  ],
  caribe: [
    "caribe",
    "caribbean",
    "riviera maya",
    "cancun",
    "tulum",
    "playa del carmen",
    "quintana roo",
    "isla mujeres",
    "cozumel",
  ],
};

/** Términos de la **otra** región presentes en el texto. Vacío = coherente. */
export function regionConflicts(text: string, region: Region): string[] {
  if (region === "neutral") return [];
  const other = region === "pacifico" ? "caribe" : "pacifico";
  const normalized = normalize(text);
  return REGION_MENTIONS[other].filter((mention) => normalized.includes(normalize(mention)));
}
