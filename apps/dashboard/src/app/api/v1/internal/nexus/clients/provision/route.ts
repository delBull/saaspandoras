import { NextRequest, NextResponse } from "next/server";
import { getNexusAuthContext } from "@saasfly/shared";
import { provisionAcceptedClient } from "@/lib/nexus/client-provisioning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "MARKETING", "MANAGER", "OPERATOR"]);

/**
 * POST /api/v1/internal/nexus/clients/provision
 * Acción de operador: aprovisiona el tenant de un cliente que ya aceptó su
 * propuesta, carga Hermes y reenvía el acceso al portal.
 * Body: { clientId?, email?, dealPublicId? }
 */
export async function POST(req: NextRequest) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !ALLOWED_ROLES.has(String(auth.role ?? ""))) {
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 403 });
  }

  let body: { clientId?: unknown; email?: unknown; dealPublicId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  try {
    const result = await provisionAcceptedClient({
      clientId: typeof body.clientId === "string" ? body.clientId : null,
      email: typeof body.email === "string" ? body.email : null,
      dealPublicId: typeof body.dealPublicId === "string" ? body.dealPublicId : null,
      actor: auth.email || auth.wallet || "nexus_operator",
      sendMagicLink: true,
    });
    const status = result.ok ? 200 : result.code === "NOT_FOUND" ? 404 : result.code === "NOT_ACCEPTED" ? 409 : 500;
    return NextResponse.json(result, { status });
  } catch (error) {
    console.error("[nexus/clients/provision]", error);
    return NextResponse.json(
      { ok: false, code: "PROVISION_FAILED", error: "No se pudo aprovisionar el cliente." },
      { status: 500 },
    );
  }
}
