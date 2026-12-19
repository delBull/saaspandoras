import { NextResponse, type NextRequest } from "next/server";
import { collectIgDue } from "@/lib/content/ig-metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * GET /api/cron/ig-metrics — captura 24/72/168 h de las piezas de Instagram.
 *
 * Dos entradas en `apps/dashboard/vercel.json` (las horas son UTC; CDMX es
 * UTC-6 todo el año):
 *
 *  - `0 1-6 * * *`  cada hora entre 01:00 y 06:00 UTC = **19:00–00:00 CDMX**,
 *    la franja en la que el tenant publica (`content_settings.publish_hour`,
 *    por defecto 20:00 CDMX = 02:00 UTC);
 *  - `10 6 * * *`   la corrida diaria que cubre el resto de las ventanas
 *    (reels a 72 y 168 h) sin depender de la franja.
 *
 * Por qué la franja horaria: una **historia vive 24 h** y después desaparece de
 * la Graph API (`error_subcode 33`). Con una sola corrida diaria a las 06:10
 * UTC, una historia publicada a las 20:00 CDMX se puede leer a las 00:10 (4 h:
 * todavía no cumple la ventana de 24 h) y a las 00:10 del día siguiente (28 h:
 * el nodo ya no existe). Resultado: la historia muere sin lectura y el resumen
 * semanal la cuenta como pieza sin dato. Publicando a las 20:00 y leyendo cada
 * hora, la lectura de 24 h cae a las 02:00 UTC del día siguiente, dentro de la
 * ventana y dentro de la franja.
 *
 * La corrida es idempotente por `unique (publication_id, window_hours)`: repetir
 * la hora no duplica filas. `collectIgDue()` sólo toca la API para las ventanas
 * que aún no tienen lectura y se detiene por presupuesto de tiempo antes del
 * `maxDuration`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized = (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await collectIgDue(null);
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "error" }, { status: 500 });
  }
}
