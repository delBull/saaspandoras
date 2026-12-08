import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { runEmailSequence, type SequenceSummary } from "@/lib/email/sequence-runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * `GET /api/cron/email-sequence` — runner de la secuencia de email.
 *
 * Sin `org`, recorre todas las organizaciones que tengan consentimientos: así un
 * tenant nuevo hereda el motor sin tocar el cron.
 */

function sql() {
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 15 });
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orgParam = req.nextUrl.searchParams.get("org");
  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const forceWindow = req.nextUrl.searchParams.get("force") === "1";

  try {
    let orgs: string[] = [];
    if (orgParam) {
      orgs = [orgParam];
    } else {
      const db = sql();
      try {
        const rows = await db<Array<{ canonical_org_id: string }>>`
          select distinct canonical_org_id
          from email_consents
          where revoked_at is null
          limit 25
        `;
        orgs = rows.map((row) => row.canonical_org_id);
      } finally {
        await db.end({ timeout: 5 });
      }
    }

    const results: SequenceSummary[] = [];
    for (const org of orgs) {
      results.push(await runEmailSequence({ org, dryRun, forceWindow }));
    }

    return NextResponse.json({
      ok: true,
      dryRun,
      orgs: orgs.length,
      totals: results.reduce(
        (acc, item) => ({
          sent: acc.sent + item.sent,
          skipped: acc.skipped + item.skipped,
          failed: acc.failed + item.failed,
        }),
        { sent: 0, skipped: 0, failed: 0 },
      ),
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[cron/email-sequence]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
