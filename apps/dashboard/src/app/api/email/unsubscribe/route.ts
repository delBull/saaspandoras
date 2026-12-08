import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { unsubscribeSecret, unsubscribeToken } from "@/lib/email/sequence-runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/email/unsubscribe?c=<consentId>&t=<token>`
 *
 * Baja en un clic. El token es un HMAC del consentimiento: sin el secreto no se
 * puede fabricar, así que nadie da de baja a otro cambiando un id.
 *
 * Responde HTML para el clic desde el correo y JSON si se pide `?format=json`.
 */

function sql() {
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
}

function page(title: string, body: string) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title></head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A151F;font-family:Inter,Helvetica,Arial,sans-serif;color:#F5F2EA">
    <div style="max-width:480px;padding:40px 32px;text-align:center">
      <h1 style="font-size:22px;margin:0 0 12px">${title}</h1>
      <p style="font-size:15px;line-height:1.6;color:#b9b3a6;margin:0">${body}</p>
    </div>
  </body></html>`;
}

export async function GET(req: NextRequest) {
  const consentId = req.nextUrl.searchParams.get("c") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const format = req.nextUrl.searchParams.get("format");

  const secret = unsubscribeSecret();
  if (!secret) {
    const message = "NOT_CONFIGURED: falta el secreto de baja";
    if (format === "json") return NextResponse.json({ ok: false, error: message }, { status: 500 });
    return new NextResponse(page("No disponible", "La baja no está configurada. Escríbenos y te damos de baja manualmente."), {
      status: 500,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(consentId) || token.length !== 32) {
    const message = "Enlace inválido";
    if (format === "json") return NextResponse.json({ ok: false, error: message }, { status: 400 });
    return new NextResponse(page("Enlace inválido", "El enlace no es válido. Si quieres darte de baja, respóndenos ese mismo correo."), {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const expected = unsubscribeToken(consentId, secret);
  const valid = expected.length === token.length && expected === token;
  if (!valid) {
    if (format === "json") return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    return new NextResponse(page("Enlace inválido", "El enlace no coincide. Si quieres darte de baja, respóndenos ese mismo correo."), {
      status: 403,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const db = sql();
  try {
    const rows = await db<Array<{ id: string }>>`
      update email_consents
         set revoked_at = coalesce(revoked_at, now())
       where id = ${consentId}::uuid
      returning id
    `;
    if (!rows.length) {
      if (format === "json") return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
      return new NextResponse(page("No encontrado", "No encontramos ese registro."), {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (format === "json") return NextResponse.json({ ok: true, revoked: true });
    return new NextResponse(
      page("Listo", "No volverás a recibir esta secuencia. Si en el futuro quieres retomarla, escríbenos."),
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[email/unsubscribe]", message);
    if (format === "json") return NextResponse.json({ ok: false, error: message }, { status: 500 });
    return new NextResponse(page("Error", "No pudimos procesar la baja. Intenta de nuevo en un momento."), {
      status: 500,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } finally {
    await db.end({ timeout: 5 });
  }
}
