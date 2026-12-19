import { NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { clients, paymentLinks } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * `GET /api/payments/bank-instructions?linkId=...`
 *
 * Devuelve los datos de transferencia del cliente SÓLO cuando el checkout los
 * pide al elegir el método de transferencia. Nunca se incluyen en el HTML
 * inicial de la página de pago.
 */
export async function GET(req: Request) {
  const linkId = new URL(req.url).searchParams.get("linkId")?.trim() ?? "";
  if (!linkId) {
    return NextResponse.json({ ok: false, error: "Falta linkId." }, { status: 400 });
  }

  try {
    const [link] = await db
      .select()
      .from(paymentLinks)
      .where(eq(paymentLinks.id, linkId))
      .limit(1);
    if (!link || !link.isActive) {
      return NextResponse.json({ ok: false, error: "Enlace de pago no disponible." }, { status: 404 });
    }
    const methods = Array.isArray(link.methods) ? (link.methods as string[]) : [];
    if (!methods.includes("wire")) {
      return NextResponse.json(
        { ok: false, error: "La transferencia bancaria no está habilitada para este enlace." },
        { status: 409 },
      );
    }

    const [client] = await db
      .select({ metadata: clients.metadata })
      .from(clients)
      .where(eq(clients.id, link.clientId))
      .limit(1);
    const meta = asRecord(client?.metadata);
    const instructions = asRecord(meta.bankTransferInstructions);
    const clabe = typeof instructions.clabe === "string" ? instructions.clabe.trim() : "";
    const beneficiary =
      typeof instructions.beneficiary === "string" ? instructions.beneficiary.trim() : "";
    const bank = typeof instructions.bank === "string" ? instructions.bank.trim() : null;

    if (!clabe || !beneficiary) {
      return NextResponse.json(
        { ok: false, error: "Los datos bancarios de este enlace aún no están configurados." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        instructions: {
          clabe,
          beneficiary,
          bank,
          reference: link.id.slice(0, 8).toUpperCase(),
          amount: Number(link.amount),
          currency: link.currency || "USD",
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[bank-instructions] error:", error);
    return NextResponse.json({ ok: false, error: "No se pudieron cargar los datos bancarios." }, { status: 500 });
  }
}
