import { cookies } from "next/headers";
import { exchangeCode, fetchMe, saveCredentials } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/integrations/x/callback
 *
 * Paso 2: valida el state contra la cookie, canjea el código por tokens y los
 * guarda cifrados. Nunca devuelve los tokens al navegador.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) return html(400, "Autorización cancelada", `X devolvió: ${error}`);
  if (!code || !state) return html(400, "Falta el código", "X no devolvió code/state.");

  const jar = await cookies();
  const expectedState = jar.get("x_oauth_state")?.value;
  const verifier = jar.get("x_oauth_verifier")?.value;
  if (!expectedState || !verifier || expectedState !== state) {
    return html(400, "State inválido", "La cookie de autorización no coincide o expiró. Vuelve a empezar.");
  }
  jar.delete("x_oauth_state");
  jar.delete("x_oauth_verifier");

  try {
    const tokens = await exchangeCode(code, verifier);
    const me = await fetchMe(tokens.access_token);
    await saveCredentials({
      orgId: process.env.X_DEFAULT_ORG_ID || "pandoras",
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresIn: tokens.expires_in,
      scopes: tokens.scope,
      handle: me?.username ?? null,
      accountId: me?.id ?? null,
    });
    return html(200, "Conectado", `Cuenta: @${me?.username ?? "desconocida"}. Los tokens quedaron guardados cifrados.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "error desconocido";
    console.error("[X OAuth] callback:", message);
    return html(500, "No se pudo conectar", message.slice(0, 200));
  }
}

function html(status: number, title: string, detail: string) {
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title></head>
     <body style="font-family:Georgia,serif;background:#0B1710;color:#F5F2EA;display:grid;place-items:center;height:100vh;margin:0">
       <div style="max-width:520px;padding:32px;text-align:center">
         <h1 style="font-size:26px;margin:0 0 12px">${title}</h1>
         <p style="color:rgba(245,242,234,.7);line-height:1.6">${detail}</p>
       </div>
     </body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
