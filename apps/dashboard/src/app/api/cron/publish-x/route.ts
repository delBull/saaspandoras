import { NextResponse, type NextRequest } from "next/server";
import { publishXDue } from "@/lib/content/x-publisher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET/POST /api/cron/publish-x?key=...&dry=1 — publica la cola de X. */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dry = req.nextUrl.searchParams.get("dry") === "1";
  try {
    const summary = await publishXDue("pandoras", dry);
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
