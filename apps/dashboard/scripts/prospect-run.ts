/**
 * Ejecuta un job de prospección desde la terminal.
 *
 *   bun run scripts/prospect-run.ts <jobId> [orgId] [budgetMs]
 *
 * Existe para diagnóstico: corre la misma ruta que el cron
 * (`runProspectJob`) sin depender del servidor. No crea jobs, no manda correos.
 */
import { runProspectJob } from "../src/lib/prospecting/runner";

const jobId = process.argv[2];
const orgId = process.argv[3] ?? "pandoras";
const budgetMs = Number.parseInt(process.argv[4] ?? "90000", 10) || 90_000;

if (!jobId) {
  console.error("uso: bun run scripts/prospect-run.ts <jobId> [orgId] [budgetMs]");
  process.exit(1);
}

const summary = await runProspectJob({ jobId, orgId, budgetMs });
console.log(JSON.stringify(summary, null, 2));
