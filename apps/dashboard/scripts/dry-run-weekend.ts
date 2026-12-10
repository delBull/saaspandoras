/**
 * 🧪 Corrida en seco del fin de semana (sin tocar base ni proveedores)
 *
 * Demuestra con fechas fijas lo que el sistema haría un sábado y un lunes:
 *
 *  1. el candado de fin de semana del contacto institucional (¿se salta?);
 *  2. qué temas elige el generador de contenido cada día;
 *  3. qué pieza de pregunta abierta sale el sábado y a qué hora.
 *
 * No escribe en base, no pide nada al modelo y no envía correo: usa las mismas
 * funciones puras que el cron y el generador.
 *
 * Uso: `bun scripts/dry-run-weekend.ts` desde `apps/dashboard`.
 */

import { selectTopicsForRun, topicsFor } from "../src/lib/content/topic-bank";
import { draftCandidatesFor } from "../src/lib/content/draft-generator";
import { openQuestionPiece } from "../src/lib/content/open-question";
import { weekendDecision } from "../src/lib/outreach/weekend";
import {
  isWeekendIn,
  localDateKey,
  localPartsIn,
} from "../src/lib/time/business-week";

const CLOSED = { allowWeekend: false, source: "default" } as const;
const OPEN = { allowWeekend: true, source: "tenant" } as const;

const RUNS: Array<{ label: string; at: Date }> = [
  { label: "sábado 12 dic 2026 · 08:00 CDMX", at: new Date("2026-12-12T14:00:00.000Z") },
  { label: "sábado 12 dic 2026 · 20:45 CDMX", at: new Date("2026-12-13T02:45:00.000Z") },
  { label: "domingo 13 dic 2026 · 08:00 CDMX", at: new Date("2026-12-13T14:00:00.000Z") },
  { label: "lunes 14 dic 2026 · 08:45 CDMX", at: new Date("2026-12-14T14:45:00.000Z") },
];

const bank = topicsFor("snarai");
const openTopic = bank.find((topic) => topic.format === "open_question") ?? null;

for (const run of RUNS) {
  const weekend = isWeekendIn(run.at);
  const decision = weekendDecision({ policy: CLOSED, now: run.at });
  const topics = selectTopicsForRun(bank, { weekend });
  const piece = weekend ? openQuestionPiece(openTopic, run.at) : null;
  // Exactamente lo que el generador pondría en cola (sin modelo ni base).
  const candidates = draftCandidatesFor(topics, { now: run.at, usedSeries: new Set() });
  const local = localPartsIn(run.at);

  console.log(`\n=== ${run.label} ===`);
  console.log(
    `día local ${localDateKey(run.at)} (weekday ${local.weekday}) · finDeSemana=${weekend}`,
  );
  console.log(
    `outreach (allowWeekend=false): ${decision.held ? `HOLD → ${decision.resumeAt}` : "corre"}`,
  );
  console.log(
    `outreach (allowWeekend=true):  ${
      weekendDecision({ policy: OPEN, now: run.at }).held ? "hold" : "corre"
    }`,
  );
  console.log(
    `temas elegibles: ${topics.length} · candidatos: ${candidates.length} · primeros: ${candidates
      .slice(0, 7)
      .map((candidate) => candidate.topic.id)
      .join(", ")}`,
  );
  console.log(
    piece
      ? `pregunta abierta: serie ${piece.series} · variante ${piece.variant}/${piece.rotations} · publica ${piece.scheduledAt.toISOString()} · "${piece.text.slice(0, 70)}…"`
      : "pregunta abierta: no aplica hoy",
  );
}

console.log("\nFin de la corrida en seco: nada escrito en base, nada enviado.");
