import { NextResponse, type NextRequest } from "next/server";
import { runLaunchReminders } from "@/lib/marketing/launches";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET|POST /api/cron/launches` — avisos de lanzamientos externos.
 *
 * Cron de Vercel horario. Avisa por Telegram T-24 h y T-1 h de cada evento en
 * `launch_events`, y pregunta «¿se publicó?» por lo que ya pasó sin marcarse.
 * No publica nada: el calendario es de personas, no de APIs.
 *
 * Auth igual que el resto de crons: `Authorization: Bearer $CRON_SECRET` o
 * `?key=$CRON_SECRET` (Vercel manda el header).
 *
 * `?dry=1` redacta los avisos y no envía ni marca. Con `dry=1` se acepta
 * `?at=<ISO>` para ensayar una fecha: solo en seco, nunca en una corrida real.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const org = req.nextUrl.searchParams.get("org") || "pandoras";

  let now: Date | undefined;
  if (dryRun) {
    const at = req.nextUrl.searchParams.get("at");
    if (at) {
      const parsed = new Date(at);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ ok: false, error: "at inválido" }, { status: 400 });
      }
      now = parsed;
    }
  }

  try {
    const summary = await runLaunchReminders(org, { dryRun, now });
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    console.error("[cron/launches]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
