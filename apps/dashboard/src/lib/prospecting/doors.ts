import type {
  Door,
  DoorBasis,
  IssuerException,
  JobSpec,
  RawCandidate,
  SourceType,
} from "./types";

/**
 * Puertas por **fuente y semántica**, no por palabras del texto.
 *
 * Historial del error que este módulo cierra: la corrida del job `8971c582`
 * marcó `CONSOLIDATOR` a TIAA Real Estate Account, Ready Capital y Capitol
 * Federal porque el texto decía «consolidated statements». El regex se endureció
 * (palabra completa + contexto hotelero), pero seguía siendo la autoridad: una
 * mención afortunada podía decidir la puerta de cualquier fila.
 *
 * Ahora la autoridad es la fuente:
 *
 * | fuente | puerta |
 * | --- | --- |
 * | `adv` (Form ADV) | `MX_FAMILY` si la oficina principal está en México o LATAM; `PATIENT_CAPITAL` si está fuera; `null` si el país no es determinable |
 * | `formd` (Form D) | `PATIENT_CAPITAL`: emisor que acaba de abrir una oferta privada |
 * | `directory` | la que el job declare para ese evento; `null` si no declara |
 * | `sec`, `press`, `corporate`, `search` | `null` salvo mención literal en el texto |
 *
 * Nada aquí consulta red ni base de datos: son funciones puras, probadas en
 * `__tests__/doors.test.ts`.
 */

/**
 * Países de latinoamérica y Caribe hispanohablante + Brasil, en la forma en que
 * los publica el feed ADV (`Cntry="Mexico"`, `Cntry="Costa Rica"`). La lista es
 * fija a propósito: cualquier país fuera de ella tiene que declararse aquí, no
 * deducirse por parecido.
 */
export const LATAM_COUNTRIES = [
  "argentina",
  "bolivia",
  "brazil",
  "brasil",
  "chile",
  "colombia",
  "costa rica",
  "cuba",
  "dominican republic",
  "republica dominicana",
  "ecuador",
  "el salvador",
  "guatemala",
  "honduras",
  "mexico",
  "nicaragua",
  "panama",
  "paraguay",
  "peru",
  "puerto rico",
  "uruguay",
  "venezuela",
] as const;

/** Códigos de estado/provincia que sólo existen en México. */
const MX_STATE_CODES = new Set(["MX", "MEX", "DF", "CDMX"]);

/**
 * Qué hace una fuente que no asigna puerta.
 *
 *  - `SOURCE`: la fuente **siempre** decide (`adv`, `formd`, `directory`). Si no
 *    asignó puerta, la fila entra sin puerta; nunca se rescata con el texto.
 *  - `EVIDENCE`: la fuente no puede saberlo; sólo una mención literal en el
 *    documento puede asignarla.
 */
export const SOURCE_DOOR_AUTHORITY: Record<SourceType, "SOURCE" | "EVIDENCE"> = {
  adv: "SOURCE",
  formd: "SOURCE",
  directory: "SOURCE",
  corporate: "EVIDENCE",
  press: "EVIDENCE",
  search: "EVIDENCE",
  sec: "EVIDENCE",
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Palabras del nombre, tolerantes a acentos y mayúsculas. */
function wordTokens(value: string): string[] {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 1);
}

// ─── adv ─────────────────────────────────────────────────────────────────────

export interface AdvAddress {
  /** `Cntry` del feed (`"United States"`, `"Mexico"`…). */
  country?: string | null;
  /** `State` del feed (`"TX"`, `"MX"`…). */
  state?: string | null;
}

/**
 * `true` si México/LATAM, `false` si consta fuera, `null` si no es determinable.
 *
 * El `null` es deliberado: un feed sin país no autoriza a suponer México. La
 * fila entra sin puerta y se anota el motivo, en vez de inventar una.
 */
export function isMexicoOrLatam(address: AdvAddress): boolean | null {
  const country = normalize(address.country ?? "");
  const state = (address.state ?? "").trim().toUpperCase();

  // El país del feed manda (`Cntry="Mexico"`, `Cntry="United States"`). Se
  // compara por igualdad contra la lista; nada de prefijos ni parecidos.
  if (country) return LATAM_COUNTRIES.includes(country as (typeof LATAM_COUNTRIES)[number]);
  // Sin país, el único código que basta por sí solo es uno que sólo existe en
  // México. Cualquier otra cosa deja la fila sin puerta.
  if (state && MX_STATE_CODES.has(state)) return true;
  return null;
}

/** Puerta del asesor registrado, con la base declarada. */
export function advDoor(address: AdvAddress): { door: Door | null; basis: DoorBasis } {
  const latam = isMexicoOrLatam(address);
  if (latam === true) return { door: "MX_FAMILY", basis: "SOURCE_ADDRESS_MX" };
  if (latam === false) return { door: "PATIENT_CAPITAL", basis: "SOURCE_ADDRESS_OTHER" };
  return { door: null, basis: "SOURCE_ADDRESS_UNKNOWN" };
}

// ─── formd ───────────────────────────────────────────────────────────────────

/**
 * Form D es, por definición, un emisor que acaba de abrir (o ampliar) una oferta
 * privada de valores: capital de largo plazo por construcción. No se examina el
 * texto para decidirlo.
 */
export const FORMD_DOOR: { door: Door; basis: DoorBasis } = {
  door: "PATIENT_CAPITAL",
  basis: "SOURCE_FUNDRAISING",
};

// ─── directory ───────────────────────────────────────────────────────────────

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Puerta declarada por el job para la URL del evento.
 *
 * Se busca coincidencia exacta y, si no hay, por host: el operador declara
 * `https://www.alisconference.com/program` y una página seguida del mismo sitio
 * (`…/speakers`) hereda la puerta del evento. Sin declaración, `null`.
 */
export function declaredDoorFor(spec: JobSpec, url: string): Door | null {
  const declared = spec.rules.targetDoors ?? {};
  const exact = declared[url];
  if (exact) return exact;

  const host = hostOf(url);
  if (!host) return null;
  for (const [target, door] of Object.entries(declared)) {
    if (hostOf(target) === host) return door;
  }
  return null;
}

export function directoryDoor(
  spec: JobSpec,
  url: string,
): { door: Door | null; basis: DoorBasis } {
  const declared = declaredDoorFor(spec, url);
  return declared
    ? { door: declared, basis: "SOURCE_EVENT_DECLARED" }
    : { door: null, basis: "SOURCE_NO_DOOR" };
}

// ─── resolución ──────────────────────────────────────────────────────────────

export interface DoorResolution {
  door: Door | null;
  basis: DoorBasis;
}

/**
 * Puerta final de una fila.
 *
 * Orden no negociable:
 *  1. lo que la **fuente** declara (`candidate.door`, aunque sea `null`);
 *  2. si la fuente es de tipo `SOURCE` y no declaró, se queda sin puerta;
 *  3. sólo en fuentes `EVIDENCE` se acepta la mención literal del texto.
 */
export function resolveDoor(args: {
  candidate: RawCandidate;
  evidenceDoor?: Door | null;
}): DoorResolution {
  const { candidate } = args;
  if (candidate.door !== undefined) {
    const basis =
      candidate.doorBasis ?? (candidate.door ? "SOURCE_SEMANTICS" : "SOURCE_NO_DOOR");
    return { door: candidate.door, basis };
  }
  if (SOURCE_DOOR_AUTHORITY[candidate.sourceType] === "SOURCE") {
    // Fuente que decide y no declaró: no se rescata con el texto.
    return { door: null, basis: "SOURCE_NO_DOOR" };
  }
  if (args.evidenceDoor) return { door: args.evidenceDoor, basis: "TEXT_EVIDENCE" };
  return { door: null, basis: "NONE" };
}

// ─── excepciones por emisor declaradas en el job ─────────────────────────────

function matchesIssuer(company: string, entry: IssuerException): boolean {
  const haystack = ` ${wordTokens(company).join(" ")} `;
  const needle = wordTokens(entry.match).join(" ");
  if (!needle) return false;
  // Frase completa sobre el nombre normalizado: «diamondrock» sí, «diamond» no.
  return haystack.includes(` ${needle} `);
}

/** Primera excepción del job cuyo `match` aparece en el nombre del emisor. */
export function matchIssuerException(
  company: string | null,
  exceptions: IssuerException[] | undefined,
): IssuerException | null {
  if (!company || !Array.isArray(exceptions)) return null;
  for (const entry of exceptions) {
    if (!entry?.match || !entry?.reason) continue;
    if (matchesIssuer(company, entry)) return entry;
  }
  return null;
}

export interface IssuerDecision {
  status: "APPROVED" | "REJECTED" | "NEW";
  /** Motivo para `reject_reason` cuando la fila no queda aprobada. */
  rejectReason: string | null;
  /** Evidencia para `raw`, siempre presente cuando hubo excepción. */
  evidence: string | null;
  /**
   * Puerta que el operador declaró para ese emisor, si la declaró. Sólo se aplica
   * cuando la fuente no asignó ninguna.
   */
  door: Door | null;
}

/**
 * Decisión declarada por el job para un emisor.
 *
 *  - bloqueado → `REJECTED`, con el motivo copiado a `reject_reason`;
 *  - en lista blanca **con** contacto localizable → `APPROVED`;
 *  - en lista blanca **sin** contacto localizable → sigue `NEW` y se anota qué
 *    falta (`reject_reason`), porque no hay a quién escribir;
 *  - sin excepción → `NEW` (la aprobación por defecto sigue siendo humana).
 *
 * «Contacto localizable» en este módulo significa correo literal en la fuente:
 * es el único canal que la tabla guarda. No se supone `nombre@dominio`.
 */
export function issuerDecision(args: {
  company: string | null;
  allowlist: IssuerException[];
  blocklist: IssuerException[];
  email: string | null;
}): IssuerDecision | null {
  const blocked = matchIssuerException(args.company, args.blocklist);
  if (blocked) {
    return {
      status: "REJECTED",
      rejectReason: `excluido por el job: ${blocked.reason}`,
      evidence: `exclusión declarada en el job: “${blocked.match}” — ${blocked.reason}`,
      door: null,
    };
  }

  const allowed = matchIssuerException(args.company, args.allowlist);
  if (!allowed) return null;

  if (args.email) {
    return {
      status: "APPROVED",
      rejectReason: null,
      evidence: `lista blanca del job: “${allowed.match}” — ${allowed.reason}; contacto localizable: ${args.email}`,
      door: allowed.door ?? null,
    };
  }

  return {
    status: "NEW",
    rejectReason: `lista blanca del job (“${allowed.match}”): falta correo del destinatario; la fuente no publica buzón, no se inventa`,
    evidence: `lista blanca del job: “${allowed.match}” — ${allowed.reason}; sin correo en la fuente`,
    door: allowed.door ?? null,
  };
}
