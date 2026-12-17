import { NextRequest, NextResponse } from "next/server";
import { getNexusAuthContext } from "@saasfly/shared";
import { createClientSetupPaymentLink } from "@/lib/nexus/client-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "MARKETING", "MANAGER", "OPERATOR"]);

/**
 * POST /api/v1/internal/nexus/clients/payment-link
 * Crea (idempotente) el enlace de pago de la configuración inicial (USD 2,500).
 * Body: { clientId?, email?, dealPublicId?, amountUsd? }
 */
export async function POST(req: NextRequest) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !ALLOWED_ROLES.has(String(auth.role ?? ""))) {
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 403 });
  }

  let body: { clientId?: unknown; email?: unknown; dealPublicId?: unknown; amountUsd?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  try {
    const result = await createClientSetupPaymentLink({
      clientId: typeof body.clientId === "string" ? body.clientId : null,
      email: typeof body.email === "string" ? body.email : null,
      dealPublicId: typeof body.dealPublicId === "string" ? body.dealPublicId : null,
      amountUsd: body.amountUsd !== undefined ? Number(body.amountUsd) : undefined,
      actor: auth.email || auth.wallet || "nexus_operator",
    });
    const status = result.ok
      ? 200
      : result.code === "NOT_FOUND"
        ? 404
        : result.code === "NOT_ACCEPTED" || result.code === "INVALID_AMOUNT"
          ? 409
          : 500;
    return NextResponse.json(result, { status });
  } catch (error) {
    console.error("[nexus/clients/payment-link]", error);
    return NextResponse.json({ ok: false, code: "FAILED", error: "No se pudo crear el enlace de pago." }, { status: 500 });
  }
}
