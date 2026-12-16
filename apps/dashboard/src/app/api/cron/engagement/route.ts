import { NextResponse, type NextRequest } from "next/server";
import { runEngagementDigest } from "@/lib/marketing/engagement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `GET|POST /api/cron/engagement` — aviso diario de la cola de engagement.
 *
 * Un solo mensaje por organización y día: cuántos pendientes hay por plataforma y
 * el primero de la cola con su borrador. **No publica nada**: prepara el texto y
 * avisa a quien lo va a publicar desde su cuenta.
 *
 * Auth igual que `/api/cron/launches`: `Authorization: Bearer $CRON_SECRET` o
 * `?key=$CRON_SECRET` (Vercel manda el header). Sin secreto configurado no hay
 * corrida: fail-closed, no «todo autorizado».
 *
 * Anti-duplicado: vive en la tabla (`engagement_notice_log`), no aquí. El módulo
 * reclama la fila del día antes de enviar; una segunda corrida devuelve
 * `status: "duplicate"` y no manda nada. Un día que quedó en `failed` sí se
 * reintenta, porque eso no duplica: recupera.
 *
 * `?dry=1` redacta el mensaje y no envía ni marca. `?org=` sólo tiene sentido con
 * un cron que recorre varias organizaciones (hoy el schedule es de una sola).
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
    const summary = await runEngagementDigest(org, { dryRun, now });
    // `failed` es un fallo de entrega, no un «ok»: Vercel debe verlo para no
    // marcarlo como corrida sana. `duplicate` y `empty` no son errores.
    const ok = summary.status !== "failed";
    return NextResponse.json({ ok, ...summary }, { status: ok ? 200 : 502 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    console.error("[cron/engagement]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
