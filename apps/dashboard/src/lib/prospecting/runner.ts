import { db } from "@saasfly/db";
import { nexusProspectJobs, nexusProspects } from "@saasfly/db/schema";
import { and, eq, sql } from "@saasfly/db-core";
import { collectFromSource, sourcesInOrder } from "./sources";
import { issuerDecision } from "./doors";
import { dedupeKey, extractCandidate, llmAvailable, normalizeForMatch } from "./extract";
import { recordRun } from "./health";
import { ensureProspectGeoColumns, getJob, jobSpec, nextRunFor } from "./repo";
import { asSchedule, matchesRelevanceTerms, relevanceTerms } from "./spec";
import type { DoorBasis, JobSpec, RawCandidate, RunSummary, SourceResult } from "./types";
/**
 * Runner del módulo de prospección.
 *
 * Ejecuta UN job con presupuesto de tiempo (serverless) y devuelve un resumen
 * verificable. Reglas que no se negocian:
 *  - sin `source_url` no hay prospecto;
 *  - sin evidencia literal no hay correo ni nombre;
 *  - los fallos de una fuente se reportan (`warnings`), no se convierten en 0
 *    silencioso; si TODAS fallan, el job queda `FAILED` con `last_error`.
 */

const DEFAULT_BUDGET_MS = 45_000;

function matchesWord(haystack: string, keyword: string): boolean {
  const word = normalizeForMatch(keyword);
  if (!word) return false;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(haystack);
}

function excludedByRules(candidate: RawCandidate, spec: JobSpec): string | null {
  // Palabra completa, no subcadena: "intern" no debe descartar "international".
  const haystack = normalizeForMatch(`${candidate.sourceTitle ?? ""} ${candidate.text ?? ""}`);
  for (const keyword of spec.rules.excludeKeywords) {
    if (keyword && matchesWord(haystack, keyword)) return `palabra excluida: ${keyword}`;
  }
  // Relevancia declarada por el job para esta fuente. El colector puede
  // aplicarla antes (para no gastar su cupo) pero la garantía vive aquí.
  const terms = relevanceTerms(spec, candidate.sourceType);
  if (terms.length > 0) {
    const context = `${candidate.sourceTitle ?? ""} ${candidate.company ?? ""} ${candidate.text ?? ""}`;
    if (!matchesRelevanceTerms(context, terms)) {
      return `sin relevancia para ${candidate.sourceType}`;
    }
  }
  for (const domain of spec.rules.excludeDomains) {
    if (!domain) continue;
    try {
      const host = new URL(candidate.sourceUrl).hostname.toLowerCase();
      if (host === domain || host.endsWith(`.${domain}`)) return `dominio excluido: ${domain}`;
    } catch {
      // URL inválida: el candidato no debería existir; se descarta por seguridad.
      return "URL inválida";
    }
  }
  return null;
}

function tooOld(candidate: RawCandidate, spec: JobSpec, now: Date): boolean {
  if (spec.rules.maxAgeDays <= 0) return false;
  if (!candidate.publishedAt) return false;
  const published = new Date(candidate.publishedAt).getTime();
  if (!Number.isFinite(published)) return false;
  return now.getTime() - published > spec.rules.maxAgeDays * 86_400_000;
}

export interface RunJobArgs {
  jobId: string;
  orgId: string;
  budgetMs?: number;
}

export async function runProspectJob(args: RunJobArgs): Promise<RunSummary> {
  const started = Date.now();
  const deadline = started + (args.budgetMs ?? DEFAULT_BUDGET_MS);
  const job = await getJob(args.orgId, args.jobId);

  if (!job) {
    return {
      jobId: args.jobId,
      status: "FAILED",
      candidates: 0,
      extracted: 0,
      inserted: 0,
      skipped: 0,
      skipReasons: {},
      warnings: ["job no encontrado para esta organización"],
      perSource: [],
      ms: 0,
    };
  }

  if (job.status === "PAUSED") {
    return {
      jobId: job.id,
      status: "PAUSED",
      candidates: 0,
      extracted: 0,
      inserted: 0,
      skipped: 0,
      skipReasons: {},
      warnings: ["job pausado: no se ejecuta hasta reactivarlo"],
      perSource: [],
      ms: 0,
    };
  }

  await db
    .update(nexusProspectJobs)
    .set({ status: "RUNNING", lastRunAt: new Date(), updatedAt: new Date() })
    .where(eq(nexusProspectJobs.id, job.id));

  // Columnas aditivas de país/estado: la base pudo crearse antes de 0114.
  await ensureProspectGeoColumns();

  const baseSpec = jobSpec(job);
  const spec: JobSpec = {
    ...baseSpec,
    rules: {
      ...baseSpec.rules,
      maxAgeDays: job.maxAgeDays ?? baseSpec.rules.maxAgeDays,
      minConfidence: job.minConfidence ?? baseSpec.rules.minConfidence,
    },
  };

  const warnings: string[] = [];
  const perSource: RunSummary["perSource"] = [];
  let candidateCount = 0;
  let extractedCount = 0;
  let inserted = 0;
  let skipped = 0;
  const skipReasons: Record<string, number> = {};
  const skip = (reason: string) => {
    skipped += 1;
    skipReasons[reason] = (skipReasons[reason] ?? 0) + 1;
  };
  let sourcesSucceeded = 0;
  const now = new Date();

  for (const source of sourcesInOrder(spec)) {
    if (Date.now() > deadline) {
      warnings.push(`presupuesto de tiempo agotado antes de ${source}`);
      break;
    }

    let result: SourceResult;
    try {
      result = await collectFromSource(source, spec, spec.maxItemsPerSource);
    } catch (error) {
      result = {
        source,
        candidates: [],
        warning: `${source}: ${(error as Error).message ?? "error inesperado"}`,
        ms: 0,
      };
    }

    perSource.push({
      source,
      found: result.candidates.length,
      warning: result.warning,
      ms: result.ms,
    });
    if (result.warning) warnings.push(result.warning);
    if (result.candidates.length > 0 || !result.warning) sourcesSucceeded += 1;
    candidateCount += result.candidates.length;

    // Dedupe dentro de la misma corrida (varias fuentes pueden traer lo mismo).
    const seen = new Set<string>();

    for (const candidate of result.candidates) {
      if (Date.now() > deadline) {
        warnings.push(`presupuesto de tiempo agotado procesando ${source}`);
        break;
      }
      if (!candidate.sourceUrl) {
        skip("sin URL de origen");
        continue;
      }
      if (tooOld(candidate, spec, now)) {
        skip("fuera de la edad máxima");
        continue;
      }
      const excluded = excludedByRules(candidate, spec);
      if (excluded) {
        skip(excluded);
        continue;
      }

      const extracted = await extractCandidate({ candidate, spec, now, org: args.orgId });
      extractedCount += 1;

      // Regla dura del directorio: sin persona identificada no hay prospecto.
      // Una página de ponentes sin nombre resuelto es una URL, no una persona.
      if (candidate.sourceType === "directory" && !extracted.personName) {
        skip("directorio sin persona identificada");
        continue;
      }
      if (spec.rules.requireEmail && !extracted.email) {
        skip("sin correo (regla: sólo con correo)");
        continue;
      }
      if (extracted.confidence < spec.rules.minConfidence) {
        skip(`confianza < ${spec.rules.minConfidence}`);
        continue;
      }

      const key = dedupeKey({
        email: extracted.email,
        company: extracted.company,
        personName: extracted.personName,
        role: extracted.role,
        sourceUrl: candidate.sourceUrl,
      });
      if (seen.has(key)) {
        skip("duplicado en la corrida");
        continue;
      }
      seen.add(key);

      // Excepción declarada por el job (lista blanca / exclusión por emisor).
      // Es política escrita del operador, no una decisión del colector ni del
      // modelo: sin entrada en el job, la fila entra en `NEW` como siempre.
      const issuer = issuerDecision({
        company: extracted.company,
        allowlist: spec.rules.issuerAllowlist,
        blocklist: spec.rules.issuerBlocklist,
        email: extracted.email,
      });

      // La semántica de la fuente manda. La puerta declarada por el operador en la
      // lista blanca sólo rellena el hueco cuando la fuente no asignó ninguna
      // (`sec`, `press`), nunca la sustituye.
      const door = extracted.door ?? issuer?.door ?? null;
      const doorBasis: DoorBasis =
        extracted.door !== null
          ? extracted.doorBasis
          : issuer?.door
            ? "JOB_ISSUER_RULE"
            : extracted.doorBasis;

      try {
        const rows = await db
          .insert(nexusProspects)
          .values({
            jobId: job.id,
            podId: job.podId,
            canonicalOrgId: job.canonicalOrgId,
            company: extracted.company,
            personName: extracted.personName,
            role: extracted.role,
            email: extracted.email,
            door,
            country: candidate.country ?? null,
            state: candidate.state ?? null,
            sourceType: candidate.sourceType,
            sourceUrl: candidate.sourceUrl,
            sourceTitle: candidate.sourceTitle,
            publisher: candidate.publisher ?? null,
            publishedAt: candidate.publishedAt ? new Date(candidate.publishedAt) : null,
            confidence: extracted.confidence,
            extraction: extracted.extraction,
            status: issuer?.status ?? "NEW",
            rejectReason: issuer?.rejectReason ?? null,
            dedupeKey: key,
            raw: {
              evidence: extracted.evidence,
              doorBasis,
              issuer: issuer?.evidence ?? null,
              note: candidate.note ?? null,
              query: spec.query,
            },
          })
          .onConflictDoNothing({
            target: [nexusProspects.canonicalOrgId, nexusProspects.dedupeKey],
          })
          .returning({ id: nexusProspects.id });

        if (rows.length > 0) inserted += 1;
        else skip("ya existía en la bandeja");
      } catch (error) {
        warnings.push(`no se pudo guardar ${candidate.sourceUrl}: ${(error as Error).message ?? "error"}`);
        skip("error al guardar");
      }
    }
  }

  const allFailed = sourcesSucceeded === 0 && warnings.length > 0;
  const status: RunSummary["status"] = allFailed ? "FAILED" : "DONE";
  const schedule = asSchedule(job.schedule);

  await db
    .update(nexusProspectJobs)
    .set({
      status,
      runs: sql`${nexusProspectJobs.runs} + 1`,
      lastRunAt: new Date(),
      nextRunAt: nextRunFor(schedule),
      lastError: allFailed ? warnings.join(" · ").slice(0, 2000) : null,
      // `stats` se mezcla, no se reemplaza: dentro vive `health` (racha,
      // historial, auto-ajuste). Reemplazarlo borraba la memoria de la corrida
      // anterior y el límite de tres fallos nunca se alcanzaba.
      stats: {
        ...((job.stats ?? {}) as Record<string, unknown>),
        lastRun: {
          at: new Date().toISOString(),
          candidates: candidateCount,
          extracted: extractedCount,
          inserted,
          skipped,
          skipReasons,
          llm: llmAvailable(),
          perSource,
        },
      },
      updatedAt: new Date(),
    })
    .where(and(eq(nexusProspectJobs.id, job.id), eq(nexusProspectJobs.canonicalOrgId, args.orgId)));

  const summary: RunSummary = {
    jobId: job.id,
    status,
    candidates: candidateCount,
    extracted: extractedCount,
    inserted,
    skipped,
    skipReasons,
    warnings,
    perSource,
    ms: Date.now() - started,
  };

  // Salud de la corrida: por fuente, diagnóstico, auto-ajuste acotado y aviso
  // al equipo. Si este registro falla, la corrida **ya está persistida**: se
  // devuelve el fallo como warning en lugar de perder el resultado.
  try {
    const health = await recordRun(db, { jobId: job.id, orgId: args.orgId, summary });
    summary.health = health;
    summary.status = health.status as RunSummary["status"];
  } catch (error) {
    summary.warnings.push(
      `no se pudo registrar la salud de la corrida: ${(error as Error).message ?? "error"}`,
    );
  }

  return summary;
}
