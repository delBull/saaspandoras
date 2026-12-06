import { NextResponse, type NextRequest } from "next/server";
import { getStatus, getDatabaseInfo } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/v1/integrations/x/status?key=<CRON_SECRET> — estado sin tokens. */
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const allowed = [process.env.X_BOOTSTRAP_KEY, process.env.CRON_SECRET].filter(Boolean) as string[];
  if (!allowed.length || !allowed.includes(key)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orgId = req.nextUrl.searchParams.get("org") || process.env.X_DEFAULT_ORG_ID || "pandoras";
  const info = await getDatabaseInfo().catch((err) => ({ error: err instanceof Error ? err.message : "error" }));
  try {
    const status = await getStatus(orgId);
    return NextResponse.json({ ok: true, orgId, connected: Boolean(status), account: status ?? null, database: info });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message, database: info }, { status: 500 });
  }
}
