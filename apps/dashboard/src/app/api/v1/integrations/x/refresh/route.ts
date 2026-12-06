import { NextResponse, type NextRequest } from "next/server";
import { getValidAccessToken, getStatus } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/v1/integrations/x/refresh?key=<CRON_SECRET>
 * Refresca el token si está por vencer. No devuelve el token.
 */
export async function POST(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const allowed = [process.env.X_BOOTSTRAP_KEY, process.env.CRON_SECRET].filter(Boolean) as string[];
  if (!allowed.length || !allowed.includes(key)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orgId = req.nextUrl.searchParams.get("org") || process.env.X_DEFAULT_ORG_ID || "pandoras";
  try {
    await getValidAccessToken(orgId);
    const status = await getStatus(orgId);
    return NextResponse.json({ ok: true, expiresAt: status?.expires_at ?? null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
