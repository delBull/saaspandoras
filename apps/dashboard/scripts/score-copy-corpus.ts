/**
 * 📊 Corpus real de copy vs. `scoreHuman`
 *
 * Mide lo que ya existe, sin tocar la base y sin humanizar nada: el corpus se
 * puntúa **tal como está** para responder una sola pregunta: ¿el copy necesita
 * mejoras o sale tal cual y el humanizador aplica desde la siguiente tanda?
 *
 * Corpus:
 *  1. `x_posts.text` (todas las piezas cargadas).
 *  2. Plantillas de email de `PROGRAMAS_EMAIL` (narai_base + pandoras_saas):
 *     asunto + párrafos del cuerpo, con los `{{marcadores}}` visibles.
 *  3. Las 72 celdas de `COPY_MATRIX`, compuestas como cuando no hay fuente
 *     (apertura sin nombre + gancho + cierre + firma).
 *  4. Los 5 mensajes base de `docs/PROSPECCION-PRIMER-CONTACTO.md` §4.
 *
 * Uso (desde `apps/dashboard`, con `DATABASE_URL` en el entorno):
 *   bun run scripts/score-copy-corpus.ts
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { PROGRAMAS_EMAIL } from "@saasfly/shared";
import { scoreHuman, humanize, type HumanCheckName, type HumanScore } from "../src/lib/content/humanize";
import { COPY_MATRIX } from "../src/lib/outreach/variants";

interface Sample {
  corpus: string;
  id: string;
  text: string;
}

interface Measured extends Sample {
  score: number;
  verdict: string;
  weakest: { check: HumanCheckName; score: number; detail: string };
}

function weakest(checks: HumanScore["checks"]): Measured["weakest"] {
  const entries = Object.entries(checks) as Array<[HumanCheckName, HumanScore["checks"][HumanCheckName]]>;
  const [check, value] = entries.reduce(
    (worst, current) => (current[1].score < worst[1].score ? current : worst),
    entries[0]!,
  );
  return { check, score: value.score, detail: value.detail };
}

function measure(sample: Sample): Measured {
  const scored = scoreHuman(sample.text);
  return {
    ...sample,
    score: Math.round(scored.overall * 10) / 10,
    verdict: scored.verdict,
    weakest: weakest(scored.checks),
  };
}

function stats(rows: Measured[]) {
  if (!rows.length) return { n: 0, mean: 0, min: 0, max: 0 };
  const scores = rows.map((row) => row.score);
  return {
    n: rows.length,
    mean: Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10,
    min: Math.min(...scores),
    max: Math.max(...scores),
  };
}

function report(name: string, rows: Measured[], worstCount = 10): string {
  const summary = stats(rows);
  const verdicts = rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.verdict] = (acc[row.verdict] ?? 0) + 1;
    return acc;
  }, {});
  const lines = [
    `### ${name}`,
    "",
    `n = **${summary.n}** · media **${summary.mean}** · mínimo **${summary.min}** · máximo **${summary.max}** · ` +
      `PASS ${verdicts.PASS ?? 0} / REVIEW ${verdicts.REVIEW ?? 0} / FLAGGED ${verdicts.FLAGGED ?? 0}`,
    "",
    `| # | id | score | veredicto | check más débil | motivo |`,
    `| --- | --- | --- | --- | --- | --- |`,
  ];
  for (const [index, row] of [...rows].sort((a, b) => a.score - b.score).slice(0, worstCount).entries()) {
    const motive = row.weakest.detail.replace(/\|/g, "/").slice(0, 120);
    const id = row.id.replace(/\|/g, "/").slice(0, 60);
    lines.push(
      `| ${index + 1} | \`${id}\` | ${row.score} | ${row.verdict} | ${row.weakest.check} (${row.weakest.score}) | ${motive} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}

/** Bloques `> …` de las cinco secciones §4 del documento de primer contacto. */
function firstContactSamples(): Sample[] {
  const path = fileURLToPath(new URL("../../../docs/PROSPECCION-PRIMER-CONTACTO.md", import.meta.url));
  let doc: string;
  try {
    doc = readFileSync(path, "utf8");
  } catch {
    return [];
  }
  const section = doc.split("## 4. Mensajes base por puerta")[1]?.split("## 5. Reglas de envío")[0] ?? "";
  const chunks = section.split(/^### 4\.\d+.*$/gm).slice(1);
  const headers = [...section.matchAll(/^### 4\.\d+.*$/gm)].map((match) => match[0]);

  return chunks.flatMap((chunk, index) => {
    const quoted = chunk
      .split("\n")
      .filter((line) => line.trimStart().startsWith(">"))
      .map((line) => line.replace(/^\s*>\s?/, ""));
    if (!quoted.length) return [];
    let text = quoted.join("\n");
    // El hueco personalizado no es copy: se quita para no puntuar una llave.
    text = text
      .split("\n")
      .filter((line) => !/^\{(?:verified fact|hecho verificado)\}$/i.test(line.trim()))
      .join("\n")
      .replace(/\{(?:name|nombre)\}/gi, "Mitchell")
      .trim();
    const door = /`([A-Z_]+)`/.exec(headers[index] ?? "")?.[1] ?? `msg-${index + 1}`;
    return [{ corpus: "first-contact-doc", id: door, text }];
  });
}

async function xSamples(): Promise<Sample[]> {
  const url = process.env.DATABASE_URL;
  if (!url) return [];
  const db = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  try {
    const rows = await db<Array<{ canonical_org_id: string; series: string; text: string }>>`
      select canonical_org_id, series, text
      from x_posts
      where length(trim(text)) > 0
      order by scheduled_at, series
    `;
    return rows.map((row) => ({
      corpus: "x_posts",
      id: `${row.canonical_org_id}/${row.series}`,
      text: row.text,
    }));
  } finally {
    await db.end({ timeout: 5 });
  }
}

function emailSamples(): Sample[] {
  return Object.values(PROGRAMAS_EMAIL).flatMap((program) =>
    program.steps.map((step) => ({
      corpus: `email:${program.id}`,
      id: step.id,
      text: `${step.subject}\n\n${step.body.join("\n\n")}`,
    })),
  );
}

function matrixSamples(): Sample[] {
  return Object.values(COPY_MATRIX).map((cell) => ({
    corpus: "copy-matrix",
    id: cell.id,
    text: [cell.openings[0]?.withoutName ?? "", cell.regionHook, cell.closing, cell.signature]
      .filter(Boolean)
      .join("\n\n"),
  }));
}

async function main() {
  const x = (await xSamples()).map(measure);
  const emails = emailSamples().map(measure);
  const matrix = matrixSamples().map(measure);
  const first = firstContactSamples().map(measure);

  const sections = [
    report("1. Posts de X (`x_posts`, texto tal como está)", x),
    report("2. Plantillas de email (`narai_base` + `pandoras_saas`)", emails),
    report("3. Matriz de outreach (72 celdas, sin hecho de fuente)", matrix),
    report("4. Documento de primer contacto (5 mensajes base)", first),
  ];

  const all = [...x, ...emails, ...matrix, ...first];
  const summary = stats(all);
  const verdicts = all.reduce<Record<string, number>>((acc, row) => {
    acc[row.verdict] = (acc[row.verdict] ?? 0) + 1;
    return acc;
  }, {});

  console.log(`# Corpus de copy · scoreHuman\n`);
  console.log(
    `Total **${summary.n}** piezas · media **${summary.mean}** · mínimo **${summary.min}** · ` +
      `máximo **${summary.max}** · PASS ${verdicts.PASS ?? 0} / REVIEW ${verdicts.REVIEW ?? 0} / ` +
      `FLAGGED ${verdicts.FLAGGED ?? 0}\n`,
  );
  console.log(sections.join("\n"));

  console.log("### Los 10 peores de todo el corpus\n");
  console.log("| # | corpus | id | score | veredicto | check más débil | motivo |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const [index, row] of all
    .sort((a, b) => a.score - b.score)
    .slice(0, 10)
    .entries()) {
    const motive = row.weakest.detail.replace(/\|/g, "/").slice(0, 120);
    console.log(
      `| ${index + 1} | ${row.corpus} | \`${row.id}\` | ${row.score} | ${row.verdict} | ` +
        `${row.weakest.check} (${row.weakest.score}) | ${motive} |`,
    );
  }

  // Qué cambiaría si el humanizador corriera sobre el mismo corpus. No escribe
  // en base: mide el delta para decidir si hay que reescribir o sólo aplicar.
  console.log("\n### Efecto del humanizador sobre el mismo corpus (sin escribir en base)\n");
  console.log("| corpus | n | media antes | media después | PASS antes | PASS después |");
  console.log("| --- | --- | --- | --- | --- | --- |");
  for (const corpus of [...new Set(all.map((row) => row.corpus))]) {
    const rows = all.filter((row) => row.corpus === corpus);
    const after = rows.map((row) => scoreHuman(humanize(row.text)));
    const meanAfter = after.reduce((sum, value) => sum + value.overall, 0) / Math.max(after.length, 1);
    console.log(
      `| ${corpus} | ${rows.length} | ${stats(rows).mean} | ${Math.round(meanAfter * 10) / 10} | ` +
        `${rows.filter((row) => scoreHuman(row.text).verdict === "PASS").length} | ` +
        `${after.filter((value) => value.verdict === "PASS").length} |`,
    );
  }
}

await main();
