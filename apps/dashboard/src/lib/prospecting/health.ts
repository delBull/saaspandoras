import type { DrizzleClient } from "@saasfly/db";
import { nexusProspectJobs } from "@saasfly/db/schema";
import { and, eq } from "@saasfly/db-core";
import { notifyTeamTelegram } from "@/lib/nexus/telegram-notify";
import { normalizeSpec } from "./spec";
import type { JobSpec, RunSummary, SourceType } from "./types";

/**
 * Salud de la prospección.
 *
 * El problema que resuelve este módulo no es "recolectar mejor", es **no
 * quedarse en cero sin avisar**. Un job que devuelve 0 prospectos es
 * indistinguible de un job sano si nadie mira: aquí cada corrida deja
 * constancia por fuente, un diagnóstico con causa probable y una acción
 * concreta, y —si el patrón se repite— un aviso al equipo por Telegram.
 *
 * Reglas duras:
 *  - un fallo de fuente no se convierte en "0 resultados normales": se marca
 *    `error` y el diagnóstico nombra la fuente;
 *  - el auto-ajuste es acotado: sólo baja `minConfidence` de 5 en 5, nunca por
 *    debajo del piso, y sólo cuando hubo fuentes sanas y **cero candidatos**;
 *  - nada de esto inventa prospectos: la salud se registra, no se rellena.
 *
 * Los datos viven en columnas existentes de `nexus_prospect_jobs`
 * (`stats.health`, `min_confidence`, `last_error`, `status`): no se crea tabla.
 */

export const HEALTH_VERSION = 1;
/** Piso absoluto del auto-ajuste: por debajo, la bandeja se llena de ruido. */
export const MIN_CONFIDENCE_FLOOR = 25;
/** Paso del auto-ajuste. */
export const CONFIDENCE_STEP = 5;
/** Corridas improductivas consecutivas antes de declarar el job FAILED. */
export const FAILURE_STREAK_LIMIT = 3;

export type SourceStatus = "ok" | "warning" | "error";

/** `OK` produjo prospectos · `DUPLICATE` todo ya estaba · `ZERO`/`ERROR` no produjo nada. */
export type RunOutcome = "OK" | "DUPLICATE" | "ZERO" | "ERROR";

export type DiagnosisCode =
  | "OK"
  | "ALREADY_SEEN"
  | "BUDGET_EXHAUSTED"
  | "FILTERS_TOO_STRICT"
  | "NO_TARGETS"
  | "PROVIDER_NOT_CONFIGURED"
  | "ROBOTS_BLOCKED"
  | "SOURCE_ERROR"
  | "SOURCE_FORBIDDEN"
  | "TIMEOUT"
  | "ZERO_MATCHES";

export interface SourceHealth {
  source: SourceType;
  status: SourceStatus;
  found: number;
  ms: number;
  /** Motivo literal devuelto por el recolector (nunca inventado). */
  detail: string | null;
}

export interface Diagnosis {
  code: DiagnosisCode;
  severity: "none" | "info" | "warning" | "critical";
  /** Causa probable, en una línea. */
  cause: string;
  /** Acción concreta y verificable. */
  action: string;
}

export interface JobHealth {
  version: number;
  at: string;
  outcome: RunOutcome;
  status: string;
  candidates: number;
  extracted: number;
  inserted: number;
  skipped: number;
  perSource: SourceHealth[];
  diagnosis: Diagnosis;
  /** Corridas improductivas seguidas (ZERO/ERROR). */
  failureStreak: number;
  minConfidence: number;
  tuned: { from: number; to: number; reason: string } | null;
  alerts: Array<{ kind: "ZERO" | "STREAK" | "RECOVERY"; sent: number }>;
  history: Array<{
    at: string;
    outcome: RunOutcome;
    candidates: number;
    inserted: number;
    minConfidence: number;
    code: DiagnosisCode;
  }>;
}

const HISTORY_LIMIT = 10;

// ─── clasificación ────────────────────────────────────────────────────────────

/** Marcadores de que la fuente **falló** (no de que no hubiera coincidencias). */
const FAILURE_MARKERS =
  /(HTTP 4\d\d|HTTP 5\d\d|robots\.txt|no respondió|timeout|timed out|abort|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|no configurad|NOT_CONFIGURED|feed vacío|cuerpo vacío|llegó vacío|no respond)/i;

const FORBIDDEN_MARKERS = /HTTP (401|403)|robots\.txt prohíbe/i;
const ROBOTS_MARKERS = /robots\.txt prohíbe/i;
const TIMEOUT_MARKERS = /timeout|timed out|abort|ETIMEDOUT|presupuesto de tiempo/i;

function sourceHealth(result: RunSummary["perSource"][number]): SourceHealth {
  const detail = result.warning ?? null;
  if (detail && FAILURE_MARKERS.test(detail)) {
    return { source: result.source, status: "error", found: result.found, ms: result.ms, detail };
  }
  if (detail) {
    return { source: result.source, status: "warning", found: result.found, ms: result.ms, detail };
  }
  if (result.found === 0) {
    return {
      source: result.source,
      status: "warning",
      found: 0,
      ms: result.ms,
      detail: "la fuente respondió pero no devolvió candidatos",
    };
  }
  return { source: result.source, status: "ok", found: result.found, ms: result.ms, detail: null };
}

function dominantSkipReason(skipReasons: Record<string, number>): string | null {
  let top: { reason: string; count: number } | null = null;
  for (const [reason, count] of Object.entries(skipReasons ?? {})) {
    if (!top || count > top.count) top = { reason, count };
  }
  return top?.reason ?? null;
}

function classify(summary: RunSummary): RunOutcome {
  if (summary.status === "PAUSED") return "ZERO";
  if (summary.inserted > 0) return "OK";
  if (summary.status === "FAILED") return "ERROR";
  const dominant = dominantSkipReason(summary.skipReasons);
  if (summary.candidates > 0 && dominant && /ya existía|duplicado/i.test(dominant)) {
    return "DUPLICATE";
  }
  return "ZERO";
}

/**
 * Diagnóstico determinista: causa probable + acción.
 *
 * No adivina: se apoya en lo que el runner ya reporta (estado por fuente,
 * warnings, `skipReasons`). Si no hay evidencia suficiente, lo dice.
 */
export function diagnose(input: {
  summary: RunSummary;
  spec?: Pick<JobSpec, "targetUrls" | "keywords" | "sources"> | null;
}): Diagnosis {
  const { summary, spec } = input;
  const perSource = summary.perSource.map(sourceHealth);
  const failed = perSource.filter((item) => item.status === "error");
  const warnings = summary.warnings.join(" · ");

  if (summary.status === "PAUSED") {
    return {
      code: "OK",
      severity: "info",
      cause: "el job está pausado: no se recolectó nada por decisión del operador",
      action: "reactívalo (estado QUEUED) cuando quieras volver a correrlo",
    };
  }

  if (perSource.length === 0) {
    return {
      code: "SOURCE_ERROR",
      severity: "critical",
      cause: `ninguna fuente llegó a ejecutarse · ${warnings || "sin detalle"}`,
      action: "revisa el presupuesto de tiempo y que las fuentes del spec existan",
    };
  }

  if (failed.length === perSource.length) {
    if (FORBIDDEN_MARKERS.test(warnings)) {
      return {
        code: ROBOTS_MARKERS.test(warnings) ? "ROBOTS_BLOCKED" : "SOURCE_FORBIDDEN",
        severity: "critical",
        cause: `las fuentes respondieron con bloqueo (401/403 o robots.txt): ${warnings.slice(0, 300)}`,
        action:
          "cambia el target a una página pública permitida (robots.txt abierto) o pide acceso; no se insiste",
      };
    }
    if (TIMEOUT_MARKERS.test(warnings)) {
      return {
        code: "TIMEOUT",
        severity: "critical",
        cause: `las fuentes agotaron el tiempo disponible: ${warnings.slice(0, 300)}`,
        action: "reduce maxItemsPerSource o las URLs objetivo, y vuelve a correr con más presupuesto",
      };
    }
    if (/no configurad|NOT_CONFIGURED/i.test(warnings)) {
      return {
        code: "PROVIDER_NOT_CONFIGURED",
        severity: "critical",
        cause: `falta configuración de un proveedor: ${warnings.slice(0, 300)}`,
        action: "define la variable de entorno del proveedor (p. ej. ADV_FEED_URL) antes de reintentar",
      };
    }
    return {
      code: "SOURCE_ERROR",
      severity: "critical",
      cause: `todas las fuentes fallaron: ${warnings.slice(0, 300)}`,
      action: "revisa la conectividad y el detalle por fuente antes de volver a correr",
    };
  }

  if (summary.inserted > 0) {
    return {
      code: "OK",
      severity: "none",
      cause: `${summary.inserted} prospecto(s) nuevo(s) en la bandeja`,
      action: "nada: la bandeja espera revisión humana antes de cualquier contacto",
    };
  }

  const dominant = dominantSkipReason(summary.skipReasons);

  if (summary.candidates === 0) {
    if (spec && spec.targetUrls.length === 0 && spec.sources.includes("directory")) {
      return {
        code: "NO_TARGETS",
        severity: "warning",
        cause: "la fuente de directorios no tiene URLs objetivo y el resto no devolvió candidatos",
        action: "agrega páginas de ponentes/directorio reales en targetUrls (verificadas 200 y con nombres)",
      };
    }
    if (spec && spec.keywords.length > 0) {
      return {
        code: "ZERO_MATCHES",
        severity: "warning",
        cause: `las fuentes respondieron pero ningún candidato coincide con las palabras clave (${spec.keywords.join(", ")})`,
        action: "quita las keywords y deja que el colector devuelva todo: el filtro por cargo ya lo hace la extracción",
      };
    }
    return {
      code: "ZERO_MATCHES",
      severity: "warning",
      cause: "las fuentes respondieron pero no devolvieron candidatos utilizables",
      action: "sustituye los targets por páginas con listas de personas y confirma que responden 200",
    };
  }

  if (dominant && /confianza/i.test(dominant)) {
    return {
      code: "FILTERS_TOO_STRICT",
      severity: "warning",
      cause: `${dominant}: había ${summary.candidates} candidato(s) y ninguno llegó al umbral`,
      action: "baja minConfidence o exige menos evidencia; el auto-ajuste lo hará solo si vuelve a dar 0 candidatos",
    };
  }

  if (dominant && /ya existía|duplicado/i.test(dominant)) {
    return {
      code: "ALREADY_SEEN",
      severity: "info",
      cause: `${summary.candidates} candidato(s) ya estaban en la bandeja (dedupe)`,
      action: "nada urgente: cambia los targets o amplía la consulta para traer gente nueva",
    };
  }

  if (summary.warnings.some((warning) => TIMEOUT_MARKERS.test(warning))) {
    return {
      code: "BUDGET_EXHAUSTED",
      severity: "warning",
      cause: "el presupuesto de tiempo se agotó a mitad de la corrida",
      action: "reduce maxItemsPerSource o corre otra vez para completar las fuentes pendientes",
    };
  }

  return {
    code: "FILTERS_TOO_STRICT",
    severity: "warning",
    cause: `hubo ${summary.candidates} candidato(s) y ${summary.skipped} descarte(s), ninguno entró${dominant ? ` (motivo dominante: ${dominant})` : ""}`,
    action: "revisa los motivos de descarte y relaja la regla que más descarta",
  };
}

// ─── persistencia ─────────────────────────────────────────────────────────────

export interface RecordRunInput {
  jobId: string;
  /** Si se omite, se actualiza el job por id (el runner ya validó la organización). */
  orgId?: string;
  summary: RunSummary;
  /** Reloj inyectable para pruebas. */
  now?: Date;
}

function previousHealth(stats: unknown): JobHealth | null {
  if (!stats || typeof stats !== "object") return null;
  const health = (stats as Record<string, unknown>).health;
  if (!health || typeof health !== "object") return null;
  const candidate = health as Partial<JobHealth>;
  if (candidate.version !== HEALTH_VERSION) return null;
  return candidate as JobHealth;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildTelegramText(params: {
  label: string;
  jobId: string;
  outcome: RunOutcome;
  diagnosis: Diagnosis;
  inserted: number;
  candidates: number;
  perSource: SourceHealth[];
  failureStreak: number;
  minConfidence: number;
  kind: "ZERO" | "STREAK" | "RECOVERY";
}): string {
  const header =
    params.kind === "RECOVERY"
      ? "✅ <b>Prospección recuperada</b>"
      : params.kind === "STREAK"
        ? "🛑 <b>Prospección detenida</b>"
        : "⚠️ <b>Prospección sin resultados</b>";
  const sources = params.perSource
    .map((item) => `  · ${item.source}: ${item.status} (${item.found})`)
    .join("\n");
  const lines = [
    header,
    `<b>Job:</b> ${escapeHtml(params.label)}`,
    `<b>ID:</b> ${params.jobId}`,
    `<b>Causa:</b> ${escapeHtml(params.diagnosis.cause)}`,
    `<b>Acción:</b> ${escapeHtml(params.diagnosis.action)}`,
    `<b>Candidatos:</b> ${params.candidates} · <b>Insertados:</b> ${params.inserted}`,
    `<b>Confianza mínima vigente:</b> ${params.minConfidence}`,
  ];
  if (params.failureStreak > 0) lines.push(`<b>Corridas improductivas seguidas:</b> ${params.failureStreak}`);
  if (sources) lines.push(`<b>Fuentes:</b>\n${sources}`);
  return lines.join("\n");
}

/**
 * Registra una corrida y reacciona: persiste salud por fuente, diagnostica,
 * auto-ajusta (acotado) y avisa por Telegram cuando corresponde.
 *
 * Devuelve el snapshot guardado. Lanza si el job no existe: el llamador decide
 * (el runner lo convierte en warning, nunca en éxito silencioso).
 */
export async function recordRun(
  database: DrizzleClient,
  input: RecordRunInput,
): Promise<JobHealth> {
  const now = input.now ?? new Date();
  const where = input.orgId
    ? and(eq(nexusProspectJobs.id, input.jobId), eq(nexusProspectJobs.canonicalOrgId, input.orgId))
    : eq(nexusProspectJobs.id, input.jobId);

  const [job] = await database.select().from(nexusProspectJobs).where(where).limit(1);
  if (!job) throw new Error(`job de prospección no encontrado: ${input.jobId}`);

  const spec = normalizeSpec(job.spec, job.query);
  const perSource = input.summary.perSource.map(sourceHealth);
  const paused = input.summary.status === "PAUSED";
  const outcome = classify(input.summary);
  const diagnosis = diagnose({ summary: input.summary, spec });
  const previous = previousHealth(job.stats);
  const previousStreak = Number(previous?.failureStreak ?? 0);
  const failureStreak =
    paused || outcome === "OK" || outcome === "DUPLICATE" ? (paused ? previousStreak : 0) : previousStreak + 1;
  const currentMin = Number(job.minConfidence ?? spec.rules.minConfidence);

  // ── auto-ajuste acotado ────────────────────────────────────────────────────
  // Sólo con fuentes sanas y CERO candidatos: si hubo candidatos, el problema
  // son los filtros del operador, no la fuente, y relajar a ciegas no ayuda.
  const sourcesHealthy = perSource.length > 0 && perSource.every((item) => item.status !== "error");
  const tune =
    !paused &&
    outcome === "ZERO" &&
    sourcesHealthy &&
    input.summary.candidates === 0 &&
    currentMin > MIN_CONFIDENCE_FLOOR;
  const nextMin = tune
    ? Math.max(MIN_CONFIDENCE_FLOOR, currentMin - CONFIDENCE_STEP)
    : currentMin;
  const tuned = tune
    ? {
        from: currentMin,
        to: nextMin,
        reason: "corrida con fuentes sanas y cero candidatos: se relaja la confianza mínima",
      }
    : null;

  // ── estado del job ─────────────────────────────────────────────────────────
  const reachedLimit = !paused && failureStreak >= FAILURE_STREAK_LIMIT;
  const status = reachedLimit ? "FAILED" : input.summary.status;
  const lastError =
    outcome === "OK" || outcome === "DUPLICATE"
      ? null
      : `${outcome === "ERROR" ? "Fallo de recolección" : "Sin prospectos"}: ${diagnosis.cause} → ${diagnosis.action}`.slice(
          0,
          2000,
        );

  // ── avisos ────────────────────────────────────────────────────────────────
  const alerts: JobHealth["alerts"] = [];
  const notify = async (kind: "ZERO" | "STREAK" | "RECOVERY") => {
    const sent = await notifyTeamTelegram(
      buildTelegramText({
        label: job.label,
        jobId: job.id,
        outcome,
        diagnosis,
        inserted: input.summary.inserted,
        candidates: input.summary.candidates,
        perSource,
        failureStreak,
        minConfidence: nextMin,
        kind,
      }),
    );
    alerts.push({ kind, sent });
  };

  if (!paused && (outcome === "ZERO" || outcome === "ERROR")) {
    await notify("ZERO");
  }
  if (reachedLimit && previousStreak < FAILURE_STREAK_LIMIT) {
    await notify("STREAK");
  }
  if (outcome === "OK" && previousStreak > 0) {
    await notify("RECOVERY");
  }

  // ── snapshot ───────────────────────────────────────────────────────────────
  const health: JobHealth = {
    version: HEALTH_VERSION,
    at: now.toISOString(),
    outcome,
    status,
    candidates: input.summary.candidates,
    extracted: input.summary.extracted,
    inserted: input.summary.inserted,
    skipped: input.summary.skipped,
    perSource,
    diagnosis,
    failureStreak,
    minConfidence: nextMin,
    tuned,
    alerts,
    history: [
      ...(previous?.history ?? []),
      {
        at: now.toISOString(),
        outcome,
        candidates: input.summary.candidates,
        inserted: input.summary.inserted,
        minConfidence: nextMin,
        code: diagnosis.code,
      },
    ].slice(-HISTORY_LIMIT),
  };

  const nextSpec: JobSpec | null = tuned
    ? { ...spec, rules: { ...spec.rules, minConfidence: nextMin } }
    : null;

  await database
    .update(nexusProspectJobs)
    .set({
      status,
      minConfidence: nextMin,
      ...(nextSpec ? { spec: nextSpec as unknown as Record<string, unknown> } : {}),
      stats: {
        ...((job.stats ?? {}) as Record<string, unknown>),
        health,
      },
      lastError,
      updatedAt: now,
    })
    .where(where);

  return health;
}
