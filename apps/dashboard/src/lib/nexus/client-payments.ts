import { db } from "@saasfly/db-core";
import { clients, marketingLeads, paymentLinks, projects } from "@saasfly/db-core";
import { and, desc, eq, like } from "@saasfly/db-core";
import { resolveTreasuryWallet } from "@/lib/payments/treasury";
import { resolveClientByReference } from "./client-reference";
import {
  SETUP_CONFIGURATION_AMOUNT_USD,
  sendClientSetupPaymentEmail,
} from "./client-onboarding-emails";
import { appBaseUrl } from "./client-onboarding-emails";

/**
 * Crea el enlace de pago de la configuración inicial (USD 2,500) para un cliente
 * que ya aceptó su propuesta. Reutiliza el sistema canónico `payment_links`
 * (`/pay/[id]`); no cobra ni marca pagos: eso lo hace el flujo de verificación.
 *
 * Idempotente: si ya existe un enlace activo de configuración para el cliente,
 * lo devuelve en lugar de crear otro.
 */
export async function createClientSetupPaymentLink(input: {
  clientId?: string | null;
  email?: string | null;
  dealPublicId?: string | null;
  amountUsd?: number;
  actor: string;
}): Promise<{
  ok: boolean;
  code?: "NOT_FOUND" | "NOT_ACCEPTED" | "INVALID_AMOUNT" | "FAILED";
  error?: string;
  linkId?: string;
  url?: string;
  amountUsd?: number;
  alreadyExisted?: boolean;
}> {
  const client = await resolveClientByReference(input);

  if (!client) return { ok: false, code: "NOT_FOUND", error: "Cliente no encontrado." };

  const meta = (client.metadata as Record<string, unknown> | null) ?? {};
  const acceptance = (meta.clientAcceptance as Record<string, unknown> | null) ?? {};
  if (acceptance.status !== "ACCEPTED") {
    return {
      ok: false,
      code: "NOT_ACCEPTED",
      error: "El cliente no tiene una propuesta aceptada registrada.",
    };
  }
  if (input.dealPublicId && acceptance.dealPublicId !== input.dealPublicId) {
    return { ok: false, code: "NOT_ACCEPTED", error: "La aceptación no corresponde a este Deal Room." };
  }

  const metaAmount = Number(meta.paymentSetupAmountUsd);
  const amountUsd = Number(
    input.amountUsd ??
      (Number.isFinite(metaAmount) && metaAmount > 0 ? metaAmount : SETUP_CONFIGURATION_AMOUNT_USD),
  );
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1_000_000) {
    return { ok: false, code: "INVALID_AMOUNT", error: "Monto inválido." };
  }

  try {
    const [existing] = await db
      .select({ id: paymentLinks.id, amount: paymentLinks.amount })
      .from(paymentLinks)
      .where(
        and(
          eq(paymentLinks.clientId, client.id),
          eq(paymentLinks.isActive, true),
          like(paymentLinks.title, "Configuración inicial%"),
        ),
      )
      .orderBy(desc(paymentLinks.createdAt))
      .limit(1);

    if (existing) {
      return {
        ok: true,
        linkId: existing.id,
        url: `/pay/${existing.id}`,
        amountUsd: Number(existing.amount),
        alreadyExisted: true,
      };
    }

    const treasury = resolveTreasuryWallet();
    const [created] = await db
      .insert(paymentLinks)
      .values({
        clientId: client.id,
        title: `Configuración inicial — ${client.name || client.email}`,
        description:
          "Pago de la configuración inicial (USD 2,500) del piloto de 90 días.",
        amount: amountUsd.toFixed(2),
        currency: "USD",
        methods: ["crypto", "wire"],
        destinationWallet: treasury.ok ? treasury.wallet : null,
        isActive: true,
        createdBy: input.actor,
      })
      .returning({ id: paymentLinks.id, amount: paymentLinks.amount });

    if (!created) {
      return { ok: false, code: "FAILED", error: "No se pudo crear el enlace de pago." };
    }

    // Guardar referencia para que el segundo correo y Growth lo incluyan.
    const createdAt = new Date().toISOString();
    await db
      .update(clients)
      .set({
        metadata: {
          ...meta,
          paymentSetupLinkId: created.id,
          paymentSetupUrl: `/pay/${created.id}`,
          paymentSetupAmountUsd: Number(created.amount),
          paymentSetupCreatedAt: createdAt,
        },
        updatedAt: new Date(),
      })
      .where(eq(clients.id, client.id))
      .catch((error) => {
        console.warn("[ClientPayments] No se pudo guardar paymentSetupLinkId:", error);
      });

    // Reflejar el enlace en el pipeline de Growth OS de Pandora's (best-effort).
    try {
      const [pandoras] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.slug, "pandoras"))
        .limit(1);
      if (pandoras) {
        const [lead] = await db
          .select({ id: marketingLeads.id, metadata: marketingLeads.metadata })
          .from(marketingLeads)
          .where(
            and(
              eq(marketingLeads.projectId, pandoras.id),
              eq(marketingLeads.email, String(client.email || "").toLowerCase()),
            ),
          )
          .limit(1);
        if (lead) {
          const leadMeta = (lead.metadata as Record<string, unknown> | null) ?? {};
          await db
            .update(marketingLeads)
            .set({
              metadata: {
                ...leadMeta,
                paymentSetupLinkId: created.id,
                paymentSetupUrl: `/pay/${created.id}`,
                paymentSetupAmountUsd: Number(created.amount),
                paymentSetupCreatedAt: createdAt,
              },
              nextStep: "Pago de configuración inicial y kickoff",
              updatedAt: new Date(),
            })
            .where(eq(marketingLeads.id, lead.id));
        }
      }
    } catch (error) {
      console.warn("[ClientPayments] No se pudo actualizar lead de Growth:", error);
    }

    return {
      ok: true,
      linkId: created.id,
      url: `/pay/${created.id}`,
      amountUsd: Number(created.amount),
      alreadyExisted: false,
    };
  } catch (error) {
    console.error("[ClientPayments] create setup link failed:", error);
    return {
      ok: false,
      code: "FAILED",
      error: error instanceof Error ? error.message : "No se pudo crear el enlace de pago.",
    };
  }
}

/**
 * Garantiza el enlace de pago de la configuración inicial y lo envía una sola
 * vez por correo después de la firma en el Deal Room. Idempotente: si ya se
 * envió, no repite el correo; si el enlace existe, lo reutiliza.
 */
export async function ensureClientSetupPaymentEmail(input: {
  clientId?: string | null;
  email?: string | null;
  dealPublicId?: string | null;
  actor?: string;
}): Promise<{
  ok: boolean;
  code?: "NOT_FOUND" | "NOT_ACCEPTED" | "INVALID_AMOUNT" | "FAILED" | "EMAIL_FAILED";
  error?: string;
  sent?: boolean;
  linkId?: string;
  url?: string;
  amountUsd?: number;
}> {
  const created = await createClientSetupPaymentLink({
    clientId: input.clientId,
    email: input.email,
    dealPublicId: input.dealPublicId,
    actor: input.actor || "after_signature",
  });
  if (!created.ok || !created.linkId || !created.url) {
    return created;
  }

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, (await resolveClientByReference(input))?.id ?? ""))
    .limit(1);
  if (!client) {
    return { ok: false, code: "NOT_FOUND", error: "Cliente no encontrado." };
  }

  const meta = (client.metadata as Record<string, unknown> | null) ?? {};
  if (typeof meta.paymentSetupEmailSentAt === "string" && meta.paymentSetupEmailSentAt) {
    return {
      ok: true,
      sent: false,
      linkId: created.linkId,
      url: created.url,
      amountUsd: created.amountUsd,
    };
  }

  const acceptance = (meta.clientAcceptance as Record<string, unknown> | null) ?? {};
  const recipientEmail = String(client.email || input.email || "").trim().toLowerCase();
  if (!recipientEmail) {
    return { ok: false, code: "NOT_FOUND", error: "Cliente sin email." };
  }

  const paymentUrl = `${appBaseUrl()}${created.url}`;
  const sent = await sendClientSetupPaymentEmail({
    recipientEmail,
    recipientName:
      typeof acceptance.signerName === "string" && acceptance.signerName
        ? acceptance.signerName
        : client.name || recipientEmail,
    company: client.name || recipientEmail,
    dealPublicId: input.dealPublicId ?? (typeof acceptance.dealPublicId === "string" ? acceptance.dealPublicId : null),
    clientId: client.id,
    paymentUrl,
    amountUsd: created.amountUsd,
  });

  if (!sent.success) {
    return {
      ok: false,
      code: "EMAIL_FAILED",
      error: sent.error ?? "No se pudo enviar el correo de pago.",
      sent: false,
      linkId: created.linkId,
      url: created.url,
      amountUsd: created.amountUsd,
    };
  }

  const nowIso = new Date().toISOString();
  await db
    .update(clients)
    .set({
      metadata: {
        ...meta,
        paymentSetupEmailSentAt: nowIso,
        paymentSetupEmailProviderId: sent.id ?? null,
      },
      updatedAt: new Date(),
    })
    .where(eq(clients.id, client.id))
    .catch((error) => {
      console.warn("[ClientPayments] No se pudo guardar paymentSetupEmailSentAt:", error);
    });

  return {
    ok: true,
    sent: true,
    linkId: created.linkId,
    url: created.url,
    amountUsd: created.amountUsd,
  };
}
