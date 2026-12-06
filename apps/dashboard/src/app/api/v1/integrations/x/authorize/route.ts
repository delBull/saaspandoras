import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { authorizeUrl, createPkce, isOperator } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/integrations/x/authorize?key=<CRON_SECRET>
 *
 * Paso 1 del flujo OAuth 2.0 con PKCE. Guarda el verificador y el state en
 * cookies HttpOnly por 10 minutos y manda a X.
 */
export async function GET(req: NextRequest) {
  if (!(await isOperator(req))) {
    // Diagnóstico: dice si hay sesión y qué rol trae, para no depurar a ciegas.
    let diagnosis: Record<string, unknown> = {};
    try {
      const { getNexusAuthContext } = await import("@saasfly/shared");
      const auth = await getNexusAuthContext(new Headers(req.headers));
      diagnosis = { authenticated: auth.isAuthenticated, role: auth.role ?? null };
    } catch (err) {
      diagnosis = { authError: err instanceof Error ? err.message : "error" };
    }
    return NextResponse.json({ error: "Unauthorized", ...diagnosis }, { status: 401 });
  }

  const state = randomBytes(24).toString("hex");
  const { verifier, challenge } = createPkce();
  const jar = await cookies();
  const common = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: 600 };
  jar.set("x_oauth_state", state, common);
  jar.set("x_oauth_verifier", verifier, common);

  return NextResponse.redirect(authorizeUrl(state, challenge));
}
