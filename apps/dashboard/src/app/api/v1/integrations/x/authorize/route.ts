import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { authorizeUrl, createPkce } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/integrations/x/authorize?key=<CRON_SECRET>
 *
 * Paso 1 del flujo OAuth 2.0 con PKCE. Guarda el verificador y el state en
 * cookies HttpOnly por 10 minutos y manda a X.
 */
export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const allowed = [process.env.X_BOOTSTRAP_KEY, process.env.CRON_SECRET].filter(Boolean) as string[];
  if (!allowed.length || !allowed.includes(key)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const state = randomBytes(24).toString("hex");
  const { verifier, challenge } = createPkce();
  const jar = await cookies();
  const common = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: 600 };
  jar.set("x_oauth_state", state, common);
  jar.set("x_oauth_verifier", verifier, common);

  return NextResponse.redirect(authorizeUrl(state, challenge));
}
