import { NextResponse, type NextRequest } from "next/server";
import { generateXDrafts } from "@/lib/content/draft-generator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * `GET /api/cron/content-draft` — borradores a partir del banco de temas.
 *
 * Genera, no publica: deja las piezas en `x_posts` con `approved = false` para
 * que entren al lote de `/admin/content`. Sin banco de temas para la
 * organización, no hace nada.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? "";
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = req.nextUrl.searchParams.get("org") ?? "pandoras";
  const count = Number(req.nextUrl.searchParams.get("count") ?? 5) || 5;
  const dryRun = req.nextUrl.searchParams.get("dry") === "1";

  /*
   * `?at=<ISO>` permite la corrida en seco de un sábado concreto. Sólo existe
   * fuera de producción: en producción el reloj es el del servidor.
   */
  let now: Date | undefined;
  const at = req.nextUrl.searchParams.get("at");
  if (at && process.env.NODE_ENV !== "production") {
    const parsed = new Date(at);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ ok: false, error: "parámetro 'at' inválido" }, { status: 400 });
    }
    now = parsed;
  }

  try {
    const summary = await generateXDrafts({ org, count, dryRun, ...(now ? { now } : {}) });
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[cron/content-draft]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
