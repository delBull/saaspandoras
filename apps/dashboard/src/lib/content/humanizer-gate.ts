/**
 * 🚦 Puerta del humanizador — una sola forma de limpiar, medir y decidir
 *
 * `humanize.ts` sabe limpiar y puntuar; este módulo decide **qué hacer** con el
 * resultado y deja constancia. Existe porque cada emisor repetía su propia
 * combinación de `humanize` + `scoreHuman` con umbrales distintos.
 *
 * Contrato:
 *  - **Humaniza siempre** (invisibles, tipografía, léxico de relleno) y puntúa el
 *    texto ya limpio.
 *  - **Umbral por tenant** en `projects.tenantRuntimeConfig.humanizer.minScore`
 *    (0–100, default 60). Se resuelve una vez por corrida con
 *    `resolveHumanizerPolicy`; `applyHumanizer` es puro y recibe el umbral.
 *  - **No bloquea por calidad.** Un texto por debajo del umbral se devuelve con
 *    `verdict: 'REVIEW'` y el texto humanizado: quien llama decide si lo manda a
 *    revisión humana, lo descarta o lo envía. Un generador no debe quedarse sin
 *    texto porque el score sea bajo.
 *  - **Sí bloquea por contenido**: si aparece un término prohibido se lanza
 *    `HumanizerBlockedError`. Es la única excepción y no se puede desactivar
 *    desde el llamador.
 *
 * Lo que este módulo **no** hace: no reescribe hechos, no inventa copy, no
 * publica, no envía y no promete que un texto parezca humano. `scoreHuman` es
 * una heurística local, no un detector de IA.
 */

import postgres from "postgres";
import { FORBIDDEN_COPY_TERMS } from "@/lib/outreach/variants";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";
import {
  humanizeWithReport,
  scoreHuman,
  type HumanCheckName,
  type HumanizeReport,
  type HumanScore,
} from "./humanize";

export const HUMANIZER_SURFACES = [
  /** Propuestas de primer contacto (`lib/outreach/composer.ts`). */
  "outreach_email",
  /** Secuencia de email transaccional (`lib/email/sequence-runner.ts`). */
  "email_sequence",
  /** Generador de posts de X (`lib/content/draft-generator.ts`). */
  "x",
  /** Captions de Instagram al cargarse/generarse (`content/seed`). */
  "instagram",
  /** Plantillas de Telegram (`lib/growth/messages.ts`). */
  "telegram",
  /** Plantillas de WhatsApp (`lib/growth/messages.ts`). */
  "whatsapp",
  /** Superficie sin canal declarado. */
  "message",
] as const;

export type HumanizerSurface = (typeof HUMANIZER_SURFACES)[number];

/** Umbral de la casa cuando el tenant no configuró nada. */
export const DEFAULT_HUMANIZER_MIN_SCORE = 60;

export type HumanizerVerdict = "PASS" | "REVIEW";

export interface HumanizerPolicy {
  minScore: number;
  source: "tenant" | "default";
}

/** Veredicto mínimo que se guarda en payloads y eventos. */
export interface HumanizerStamp {
  score: number;
  verdict: HumanizerVerdict;
  surface: HumanizerSurface;
  minScore: number;
  weakest: { check: HumanCheckName; score: number; detail: string };
}

export interface HumanizerResult extends HumanizerStamp {
  /** Texto ya limpiado por `humanize()`. */
  text: string;
  /** Qué cambió en las tres pasadas y qué estructuras quedaron señaladas. */
  changes: HumanizeReport;
  /** `true` si `humanize()` movió al menos un carácter. */
  changed: boolean;
  /** Los cinco checks, por si el llamador quiere mostrar el detalle. */
  checks: HumanScore["checks"];
}

export interface ApplyHumanizerOptions {
  /** Organización dueña del texto. Sólo se registra; no dispara lecturas de DB. */
  org?: string | null;
  surface: HumanizerSurface;
  /**
   * Umbral 0–100. Si se omite, se usa el de la casa (60). Los llamadores
   * asíncronos pasan aquí `resolveHumanizerPolicy(org).minScore`.
   */
  minScore?: number;
  /**
   * Lista de términos que bloquean. Sustituye a `FORBIDDEN_COPY_TERMS` (no se
   * suma en silencio) para que cada superficie declare su lista sin arrastrar
   * falsos positivos de otra. Por defecto, la lista dura del outreach.
   */
  banned?: readonly string[];
}

/** Error de contenido, no de calidad. Es lo único que bloquea el flujo. */
export class HumanizerBlockedError extends Error {
  readonly code = "HUMANIZER_FORBIDDEN_TERMS";
  readonly terms: string[];
  readonly surface: HumanizerSurface;
  readonly org: string | null;

  constructor(input: {
    terms: string[];
    surface: HumanizerSurface;
    org?: string | null;
  }) {
    super(
      `HUMANIZER_FORBIDDEN_TERMS: ${input.terms.join(", ")} (${input.surface}${
        input.org ? ` · ${input.org}` : ""
      })`,
    );
    this.name = "HumanizerBlockedError";
    this.terms = input.terms;
    this.surface = input.surface;
    this.org = input.org ?? null;
  }
}

function clampMinScore(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_HUMANIZER_MIN_SCORE;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Términos prohibidos presentes en el texto. Comparación sin acentos ni
 * mayúsculas, por subcadena, igual que `findForbiddenTerms` del outreach: la
 * lista está pensada para bloquear «precio» también dentro de «precios».
 */
export function findBannedTerms(text: string, terms: readonly string[]): string[] {
  const normalized = normalizeForMatch(text);
  return terms.filter((term) => {
    const needle = normalizeForMatch(term).trim();
    return needle.length > 0 && normalized.includes(needle);
  });
}

function weakestCheck(checks: HumanScore["checks"]): HumanizerStamp["weakest"] {
  const entries = Object.entries(checks) as Array<[HumanCheckName, HumanScore["checks"][HumanCheckName]]>;
  const [check, value] = entries.reduce(
    (worst, current) => (current[1].score < worst[1].score ? current : worst),
    entries[0]!,
  );
  return { check, score: value.score, detail: value.detail };
}

/**
 * Humaniza, puntúa y decide. Función pura: no lee DB ni escribe logs.
 *
 * @throws {HumanizerBlockedError} si el texto contiene un término prohibido.
 */
export function applyHumanizer(text: string, options: ApplyHumanizerOptions): HumanizerResult {
  const surface = options.surface;
  const org = options.org ?? null;
  const minScore = clampMinScore(options.minScore ?? DEFAULT_HUMANIZER_MIN_SCORE);
  const banned = options.banned ?? FORBIDDEN_COPY_TERMS;

  const hits = findBannedTerms(text, banned);
  if (hits.length) throw new HumanizerBlockedError({ terms: hits, surface, org });

  const { text: cleaned, report } = humanizeWithReport(text);
  const scored = scoreHuman(cleaned);
  const verdict: HumanizerVerdict = scored.overall >= minScore ? "PASS" : "REVIEW";

  return {
    text: cleaned,
    score: scored.overall,
    verdict,
    changes: report,
    changed: cleaned !== text,
    surface,
    minScore,
    checks: scored.checks,
    weakest: weakestCheck(scored.checks),
  };
}

/** Forma corta para guardar en payloads (`payload.humanizer`) y eventos. */
export function humanizerStamp(result: HumanizerResult): HumanizerStamp {
  return {
    score: result.score,
    verdict: result.verdict,
    surface: result.surface,
    minScore: result.minScore,
    weakest: result.weakest,
  };
}

/**
 * Una línea por medición, para las superficies que no dejan fila donde colgarla.
 * No escribe en base: no hay lead ni tabla que lo justifique.
 */
export function logHumanizerLine(input: {
  org?: string | null;
  surface: HumanizerSurface;
  score: number;
  verdict: HumanizerVerdict;
  minScore: number;
  reference?: string | null;
}): void {
  const org = (input.org ?? "").trim() || "—";
  const reference = input.reference ? ` ref=${input.reference}` : "";
  console.info(
    `[humanizer] ${input.surface} org=${org}${reference} score=${Math.round(input.score)} ` +
      `min=${input.minScore} verdict=${input.verdict}`,
  );
}

let client: ReturnType<typeof postgres> | null = null;

function sql(): ReturnType<typeof postgres> {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 20 });
  }
  return client;
}

/**
 * Umbral del tenant. Un valor inválido **no** se sustituye en silencio por el
 * del vecino: se usa el de la casa y se marca `source: "default"`.
 */
export async function resolveHumanizerPolicy(org: string | null | undefined): Promise<HumanizerPolicy> {
  const fallback: HumanizerPolicy = {
    minScore: DEFAULT_HUMANIZER_MIN_SCORE,
    source: "default",
  };
  // Sin organización declarada no se lee la configuración de otra: la casa manda.
  if (!String(org ?? "").trim()) return fallback;
  const slug = normalizeOrgSlug(org);

  try {
    const rows = await sql()<Array<{ min_score: string | null }>>`
      select tenant_runtime_config->'humanizer'->>'minScore' as min_score
      from projects
      where slug = ${slug}
      limit 1
    `;
    const raw = rows[0]?.min_score;
    if (raw === null || raw === undefined || String(raw).trim() === "") return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      console.error(`[humanizer] minScore inválido para "${slug}": ${String(raw).slice(0, 40)}`);
      return fallback;
    }
    return { minScore: clampMinScore(parsed), source: "tenant" };
  } catch (error) {
    // No se inventa configuración: se usa el umbral de la casa y se reporta.
    console.error(
      `[humanizer] no se pudo leer el umbral de "${slug}":`,
      error instanceof Error ? error.message : error,
    );
    return fallback;
  }
}
