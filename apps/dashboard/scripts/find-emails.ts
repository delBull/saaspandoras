/**
 * Busca correo para los prospectos `NEW` que todavía no tienen uno.
 *
 *   bun run scripts/find-emails.ts <jobId> [--dry-run] [--limit=N] [--budget-ms=N]
 *
 * Tres vías, en orden (`lib/prospecting/email-discovery.ts`): reporte ADV del
 * CRD, página de contacto del sitio del despacho y filing del Form D. **No
 * envía correos**: sólo escribe `email`, `email_status` (queda `unverified`) y
 * la procedencia en `raw` (`emailSource`, `emailFoundAt`, `emailEvidence`).
 *
 * Regla dura: si no aparece un correo literal y validado, la fila se queda como
 * está. No se construye `nombre@dominio` por patrón.
 */
import postgres from "postgres";
import {
  discoverEmail,
  type DiscoveryAttempt,
  type EmailSource,
} from "../src/lib/prospecting/email-discovery";

const USAGE = "uso: bun run scripts/find-emails.ts <jobId> [--dry-run] [--limit=N] [--budget-ms=N]";

function flag(name: string): string | null {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

const jobId = process.argv[2];
if (!jobId || jobId.startsWith("--")) {
  console.error(USAGE);
  process.exit(1);
}

const dryRun = hasFlag("dry-run");
const limit = Math.max(1, Number.parseInt(flag("limit") ?? "200", 10) || 200);
const budgetMs = Math.max(10_000, Number.parseInt(flag("budget-ms") ?? "600000", 10) || 600_000);

const url =
  process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("NOT_CONFIGURED: falta DATABASE_URL");
  process.exit(1);
}

const sql = postgres(url, { ssl: "require", max: 2, idle_timeout: 20 });

interface ProspectRow {
  id: string;
  company: string | null;
  person_name: string | null;
  source_type: string;
  source_url: string;
  raw: Record<string, unknown> | null;
}

interface StrategyStats {
  attempts: number;
  found: number;
  /** Correos distintos que aportó esta estrategia. */
  unique: number;
  errors: number;
}

const started = Date.now();
const stats: Record<EmailSource, StrategyStats> = {
  adv_2a: { attempts: 0, found: 0, unique: 0, errors: 0 },
  contact_page: { attempts: 0, found: 0, unique: 0, errors: 0 },
  form_d: { attempts: 0, found: 0, unique: 0, errors: 0 },
};

try {
  const jobs = await sql<Array<{ id: string; label: string; canonical_org_id: string }>>`
    select id, label, canonical_org_id from nexus_prospect_jobs where id = ${jobId}::uuid limit 1
  `;
  const job = jobs[0];
  if (!job) {
    console.error(`job no encontrado: ${jobId}`);
    process.exit(1);
  }

  const before = await sql<Array<{ total: number; with_email: number }>>`
    select count(*)::int as total, count(email)::int as with_email
    from nexus_prospects
    where job_id = ${jobId}::uuid
  `;

  const pending = await sql<ProspectRow[]>`
    select id, company, person_name, source_type, source_url, raw
    from nexus_prospects
    where job_id = ${jobId}::uuid and status = 'NEW' and email is null
    order by confidence desc, fetched_at desc
    limit ${limit}
  `;

  console.log(
    JSON.stringify(
      {
        job: { id: job.id, label: job.label, org: job.canonical_org_id },
        mode: dryRun ? "dry-run" : "apply",
        prospects: {
          total: before[0]?.total ?? 0,
          withEmail: before[0]?.with_email ?? 0,
          pendingWithoutEmail: pending.length,
        },
      },
      null,
      2,
    ),
  );

  const updates: Array<{
    id: string;
    company: string | null;
    email: string;
    emailSource: EmailSource;
    emailFoundAt: string;
    evidence: string;
    ms: number;
  }> = [];
  const attempted: Array<{ id: string; company: string | null; attempts: DiscoveryAttempt[] }> = [];
  const seenEmails = new Map<EmailSource, Set<string>>();

  for (const prospect of pending) {
    if (Date.now() - started > budgetMs) {
      console.warn(`presupuesto de tiempo agotado (${budgetMs} ms): se corta la corrida`);
      break;
    }

    const at = Date.now();
    let discovery;
    try {
      discovery = await discoverEmail({
        company: prospect.company,
        personName: prospect.person_name,
        sourceType: prospect.source_type,
        sourceUrl: prospect.source_url,
        raw: prospect.raw,
      });
    } catch (error) {
      console.error(
        `error descubriendo ${prospect.company ?? prospect.id}: ${(error as Error).message}`,
      );
      continue;
    }

    for (const attempt of discovery.attempts) {
      const bucket = stats[attempt.strategy];
      bucket.attempts += 1;
      if (attempt.status === "error") bucket.errors += 1;
    }
    attempted.push({
      id: prospect.id,
      company: prospect.company,
      attempts: discovery.attempts,
    });

    console.log(
      [
        `· ${(prospect.company ?? prospect.id).slice(0, 48)}`,
        `[${prospect.source_type}]`,
        discovery.email
          ? `→ ${discovery.email} (${discovery.emailSource})`
          : "→ sin correo",
        discovery.attempts.map((attempt) => `${attempt.strategy}:${attempt.status}`).join(" "),
        `${Date.now() - at}ms`,
      ].join(" "),
    );

    if (discovery.email && discovery.emailSource && discovery.emailFoundAt) {
      stats[discovery.emailSource].found += 1;
      const bucket = seenEmails.get(discovery.emailSource) ?? new Set<string>();
      bucket.add(discovery.email);
      seenEmails.set(discovery.emailSource, bucket);
      updates.push({
        id: prospect.id,
        company: prospect.company,
        email: discovery.email,
        emailSource: discovery.emailSource,
        emailFoundAt: discovery.emailFoundAt,
        evidence: discovery.attempts
          .map((attempt) => `${attempt.strategy}=${attempt.status}: ${attempt.detail}`)
          .join(" | ")
          .slice(0, 900),
        ms: Date.now() - at,
      });
    }

    if (dryRun) continue;

    // El sitio descubierto se guarda aunque no haya correo: es un dato de la
    // fuente (ADV Sección 1.I) y evita volver a bajarlo en la siguiente corrida.
    const websitePatch =
      discovery.website && !(prospect.raw ?? {}).website
        ? { website: discovery.website, websiteSource: "adv_2a" }
        : {};

    if (Object.keys(websitePatch).length > 0) {
      await sql`
        update nexus_prospects
           set raw = raw || ${sql.json(websitePatch as never)}, updated_at = now()
         where id = ${prospect.id}::uuid
      `;
    }

    if (!discovery.email || !discovery.emailSource || !discovery.emailFoundAt) continue;

    await sql`
      update nexus_prospects
         set email = ${discovery.email},
             email_status = 'unverified',
             raw = raw || ${sql.json({
               emailSource: discovery.emailSource,
               emailFoundAt: discovery.emailFoundAt,
               emailEvidence: discovery.attempts
                 .map((attempt) => `${attempt.strategy}=${attempt.status}: ${attempt.detail}`)
                 .join(" | ")
                 .slice(0, 900),
             } as never)},
             updated_at = now()
       where id = ${prospect.id}::uuid and email is null
    `;
  }

  const after = await sql<Array<{ total: number; with_email: number }>>`
    select count(*)::int as total, count(email)::int as with_email
    from nexus_prospects
    where job_id = ${jobId}::uuid
  `;
  const remaining = await sql<Array<{ remaining: number }>>`
    select count(*)::int as remaining
    from nexus_prospects
    where job_id = ${jobId}::uuid and status = 'NEW' and email is null
  `;

  for (const source of Object.keys(stats) as EmailSource[]) {
    stats[source].unique = seenEmails.get(source)?.size ?? 0;
  }

  console.log(
    JSON.stringify(
      {
        perStrategy: stats,
        applied: dryRun ? 0 : updates.length,
        prospects: {
          totalBefore: before[0]?.total ?? 0,
          withEmailBefore: before[0]?.with_email ?? 0,
          totalAfter: after[0]?.total ?? 0,
          withEmailAfter: after[0]?.with_email ?? 0,
          newWithoutEmail: remaining[0]?.remaining ?? 0,
        },
        found: updates.map((update) => ({
          company: update.company,
          email: update.email,
          source: update.emailSource,
          foundAt: update.emailFoundAt,
        })),
        attemptsWithoutEmail: attempted
          .filter((row) => !updates.some((update) => update.id === row.id))
          .map((row) => ({
            company: row.company,
            reasons: row.attempts.map((attempt) => `${attempt.strategy}: ${attempt.detail}`),
          })),
        ms: Date.now() - started,
      },
      null,
      2,
    ),
  );
} finally {
  await sql.end({ timeout: 5 });
}
