import { NextResponse, type NextRequest } from "next/server";
import { runDue } from "@/lib/content/publisher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET /api/cron/publish-content
 *
 * Cron de Vercel (cada 15 min). Publica lo que ya cumplió su hora.
 * Protegido por CRON_SECRET: Vercel manda `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) ||
    (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await runDue();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    console.error("[cron/publish-content]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
