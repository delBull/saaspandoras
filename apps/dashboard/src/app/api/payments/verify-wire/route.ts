import { NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { paymentLinks, transactions } from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import { markPaymentPendingConfirmation } from "@/lib/payments/payment-lifecycle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/payments/verify-wire`
 *
 * El cliente reporta que realizó una transferencia bancaria. No confirma el
 * pago: crea una transacción `pending` (idempotente), marca al cliente y su
 * lead de Growth como `pending_confirmation`, y avisa a los admins para que
 * aprueben la recepción en /admin/payments.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { linkId?: string };
    const linkId = typeof body.linkId === "string" ? body.linkId.trim() : "";

    if (!linkId) {
      return NextResponse.json({ success: false, error: "Missing linkId" }, { status: 400 });
    }

    const [link] = await db
      .select()
      .from(paymentLinks)
      .where(eq(paymentLinks.id, linkId))
      .limit(1);
    if (!link) {
      return NextResponse.json({ success: false, error: "Link not found" }, { status: 404 });
    }
    if (!link.isActive) {
      return NextResponse.json({ success: false, error: "Link is not active" }, { status: 409 });
    }
    const methods = Array.isArray(link.methods) ? (link.methods as string[]) : [];
    if (!methods.includes("wire")) {
      return NextResponse.json(
        { success: false, error: "La transferencia bancaria no está habilitada para este enlace." },
        { status: 409 },
      );
    }

    // Si ya existe una transacción completada para este enlace, no reabrir nada.
    const [completed] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.linkId, linkId), eq(transactions.status, "completed")))
      .limit(1);
    if (completed) {
      return NextResponse.json({
        success: true,
        alreadyPaid: true,
        status: "confirmed",
        message: "Este pago ya fue confirmado.",
      });
    }

    // Idempotencia: si ya hay una transferencia pendiente para este enlace,
    // no duplicar transacción ni reenviar avisos/correos.
    const [existing] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.linkId, linkId), eq(transactions.status, "pending")))
      .limit(1);
    if (existing) {
      return NextResponse.json({
        success: true,
        idempotent: true,
        status: "pending_confirmation",
        reference: link.id.slice(0, 8).toUpperCase(),
        message: "La transferencia ya estaba reportada y sigue esperando confirmación.",
      });
    }

    const [inserted] = await db
      .insert(transactions)
      .values({
        linkId: link.id,
        clientId: link.clientId,
        amount: link.amount,
        currency: link.currency || "USD",
        method: "wire",
        status: "pending",
        processedAt: new Date(),
      })
      .onConflictDoNothing({ target: [transactions.linkId, transactions.status] })
      .returning({ id: transactions.id });

    if (!inserted) {
      return NextResponse.json({
        success: true,
        idempotent: true,
        status: "pending_confirmation",
        reference: link.id.slice(0, 8).toUpperCase(),
        message: "La transferencia ya estaba reportada y sigue esperando confirmación.",
      });
    }

    const lifecycle = await markPaymentPendingConfirmation({
      linkId: link.id,
      method: "wire",
      actor: "client_wire_report",
    });

    try {
      const { sendPaymentNotification } = await import("@/lib/discord/notifier");
      await sendPaymentNotification({
        type: "payment_received",
        amount: Number(link.amount),
        currency: "USD",
        method: "wire",
        status: "pending",
        linkId: link.id,
        clientId: link.clientId,
        metadata: {
          manual: true,
          message: "Transferencia bancaria reportada · requiere verificación en /admin/payments",
        },
      });
    } catch (notifyError) {
      console.warn("[verify-wire] No se pudo notificar a admins:", notifyError);
    }

    return NextResponse.json({
      success: true,
      status: "pending_confirmation",
      reference: link.id.slice(0, 8).toUpperCase(),
      lifecycleOk: lifecycle.ok,
      message: "Transferencia reportada. El pago queda esperando confirmación.",
    });
  } catch (error) {
    console.error("[verify-wire] error:", error);
    return NextResponse.json({ success: false, error: "No se pudo registrar la transferencia." }, { status: 500 });
  }
}
