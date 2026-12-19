import { db, sql } from "@saasfly/db-core";
import { clients, marketingLeads, paymentLinks, projects } from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import {
  scheduleClientOnboardingEmails,
  processClientOnboardingEmails,
  sendClientTransferPendingEmail,
  sendClientPaymentConfirmedEmail,
} from "@/lib/nexus/client-onboarding-emails";

type ClientRow = typeof clients.$inferSelect;
type LinkRow = typeof paymentLinks.$inferSelect;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

async function loadPaymentContext(linkId: string): Promise<{ link: LinkRow; client: ClientRow } | null> {
  const [link] = await db.select().from(paymentLinks).where(eq(paymentLinks.id, linkId)).limit(1);
  if (!link) return null;
  const [client] = await db.select().from(clients).where(eq(clients.id, link.clientId)).limit(1);
  if (!client) return null;
  return { link, client };
}

async function patchClientMeta(client: ClientRow, patch: Record<string, unknown>): Promise<ClientRow> {
  const meta = asRecord(client.metadata);
  const metadata = { ...meta, ...patch };
  await db
    .update(clients)
    .set({ metadata, updatedAt: new Date() })
    .where(eq(clients.id, client.id));
  return { ...client, metadata };
}

async function patchGrowthLead(
  email: string,
  patch: Record<string, unknown>,
  nextStep?: string,
): Promise<void> {
  try {
    const [pandoras] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, "pandoras"))
      .limit(1);
    if (!pandoras) return;
    const [lead] = await db
      .select({ id: marketingLeads.id, metadata: marketingLeads.metadata })
      .from(marketingLeads)
      .where(
        and(
          eq(marketingLeads.projectId, pandoras.id),
          eq(marketingLeads.email, email.trim().toLowerCase()),
        ),
      )
      .limit(1);
    if (!lead) return;
    const leadMeta = asRecord(lead.metadata);
    await db
      .update(marketingLeads)
      .set({
        metadata: { ...leadMeta, ...patch },
        ...(nextStep ? { nextStep } : {}),
        lastEngagementAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(marketingLeads.id, lead.id));
  } catch (error) {
    console.warn("[payment-lifecycle] No se pudo actualizar Growth OS:", error);
  }
}

/**
 * Si el cliente ya tiene aceptación pero por alguna razón no existen filas de
 * onboarding, las crea (bienvenida + cuestionario +24 h). Idempotente.
 */
async function ensureOnboardingFlow(client: ClientRow): Promise<void> {
  try {
    const meta = asRecord(client.metadata);
    const acceptance = asRecord(meta.clientAcceptance);
    const dealPublicId = typeof acceptance.dealPublicId === "string" ? acceptance.dealPublicId : "";
    if (!dealPublicId || !client.email) return;

    const countRows = await db.execute(sql`
      select count(*)::int as count
        from client_onboarding_emails
       where client_id = ${client.id}
         and deal_public_id = ${dealPublicId}
    `);
    const countRow = Array.isArray(countRows) ? countRows[0] : (countRows as any)?.rows?.[0];
    if (Number(countRow?.count ?? 0) > 0) return;

    const recipientName =
      typeof acceptance.signerName === "string" && acceptance.signerName
        ? acceptance.signerName
        : client.name || client.email;
    await scheduleClientOnboardingEmails({
      dealPublicId,
      clientId: client.id,
      recipientEmail: client.email,
      recipientName,
      company: client.name || client.email,
      dealTitle: typeof acceptance.proposalTitle === "string" ? acceptance.proposalTitle : null,
      summary: client.notes || null,
      metadata: { clientId: client.id, via: "payment_lifecycle" },
    });
    await processClientOnboardingEmails({
      now: new Date(),
      limit: 2,
      dealPublicId,
      recipientEmail: client.email,
      kind: "welcome",
    });
  } catch (error) {
    console.warn("[payment-lifecycle] No se pudo asegurar el flujo de onboarding:", error);
  }
}

/**
 * El cliente reportó una transferencia bancaria. Todo el flujo sigue como si
 * estuviera pagado, pero el estado queda "pending_confirmation" hasta que un
 * admin apruebe la recepción en /admin/payments.
 */
export async function markPaymentPendingConfirmation(input: {
  linkId: string;
  method?: string;
  actor?: string;
}): Promise<{ ok: boolean; clientId?: string; linkId?: string; amountUsd?: number }> {
  const ctx = await loadPaymentContext(input.linkId);
  if (!ctx) return { ok: false };
  const { link } = ctx;
  let client = ctx.client;
  const meta = asRecord(client.metadata);
  const nowIso = new Date().toISOString();
  const method = input.method || "wire";
  const amountUsd = Number(link.amount);

  if (meta.paymentStatus !== "pending_confirmation" || !meta.paymentReportedAt) {
    client = await patchClientMeta(client, {
      paymentStatus: "pending_confirmation",
      paymentSetupStatus: "awaiting_confirmation",
      paymentMethod: method,
      paymentLinkId: link.id,
      paymentAmountUsd: amountUsd,
      paymentCurrency: link.currency || "USD",
      paymentReportedAt: nowIso,
    });
    await patchGrowthLead(
      client.email,
      {
        paymentStatus: "pending_confirmation",
        paymentMethod: method,
        paymentLinkId: link.id,
        paymentAmountUsd: amountUsd,
        paymentReportedAt: nowIso,
      },
      "Confirmar transferencia bancaria y kickoff",
    );
    await ensureOnboardingFlow(client);
  }

  const refreshedMeta = asRecord(client.metadata);
  if (!refreshedMeta.paymentPendingEmailSentAt) {
    const acceptance = asRecord(refreshedMeta.clientAcceptance);
    const sent = await sendClientTransferPendingEmail({
      recipientEmail: client.email,
      recipientName:
        typeof acceptance.signerName === "string" && acceptance.signerName
          ? acceptance.signerName
          : client.name || client.email,
      company: client.name || client.email,
      dealPublicId: typeof acceptance.dealPublicId === "string" ? acceptance.dealPublicId : null,
      clientId: client.id,
      amountUsd,
      reference: link.id.slice(0, 8).toUpperCase(),
    });
    if (sent.success) {
      client = await patchClientMeta(client, {
        paymentPendingEmailSentAt: nowIso,
        paymentPendingEmailProviderId: sent.id ?? null,
      });
    }
  }

  return { ok: true, clientId: client.id, linkId: link.id, amountUsd };
}

/**
 * Admin aprobó el pago (transferencia o cripto). Confirma el pago en el
 * cliente y en Growth OS, asegura el flujo de bienvenida/onboarding y envía
 * la confirmación al cliente.
 */
export async function markPaymentConfirmed(input: {
  linkId: string;
  method?: string;
  actor?: string;
}): Promise<{ ok: boolean; clientId?: string; linkId?: string; amountUsd?: number }> {
  const ctx = await loadPaymentContext(input.linkId);
  if (!ctx) return { ok: false };
  const { link } = ctx;
  let client = ctx.client;
  const meta = asRecord(client.metadata);
  const nowIso = new Date().toISOString();
  const method = input.method || (typeof meta.paymentMethod === "string" ? meta.paymentMethod : "wire");
  const amountUsd = Number(link.amount);
  const alreadySent = Boolean(meta.paymentConfirmedEmailSentAt);

  client = await patchClientMeta(client, {
    paymentStatus: "confirmed",
    paymentSetupStatus: "confirmed",
    paymentMethod: method,
    paymentLinkId: link.id,
    paymentAmountUsd: amountUsd,
    paymentConfirmedAt: nowIso,
    paidAt: nowIso,
    paymentConfirmedBy: input.actor || "admin",
  });
  await patchGrowthLead(
    client.email,
    {
      paymentStatus: "confirmed",
      paymentMethod: method,
      paymentLinkId: link.id,
      paymentAmountUsd: amountUsd,
      paymentConfirmedAt: nowIso,
      paidAt: nowIso,
    },
    "Kickoff semana 1 y carga de accesos",
  );
  await ensureOnboardingFlow(client);

  if (!alreadySent) {
    const acceptance = asRecord(asRecord(client.metadata).clientAcceptance);
    const sent = await sendClientPaymentConfirmedEmail({
      recipientEmail: client.email,
      recipientName:
        typeof acceptance.signerName === "string" && acceptance.signerName
          ? acceptance.signerName
          : client.name || client.email,
      company: client.name || client.email,
      dealPublicId: typeof acceptance.dealPublicId === "string" ? acceptance.dealPublicId : null,
      clientId: client.id,
      amountUsd,
      method,
    });
    if (sent.success) {
      client = await patchClientMeta(client, {
        paymentConfirmedEmailSentAt: nowIso,
        paymentConfirmedEmailProviderId: sent.id ?? null,
      });
    }
  }

  return { ok: true, clientId: client.id, linkId: link.id, amountUsd };
}

export async function markPaymentRejected(input: {
  linkId: string;
  actor?: string;
}): Promise<{ ok: boolean; clientId?: string; linkId?: string }> {
  const ctx = await loadPaymentContext(input.linkId);
  if (!ctx) return { ok: false };
  const { link } = ctx;
  const nowIso = new Date().toISOString();
  const client = await patchClientMeta(ctx.client, {
    paymentStatus: "rejected",
    paymentSetupStatus: "rejected",
    paymentRejectedAt: nowIso,
    paymentRejectedBy: input.actor || "admin",
  });
  await patchGrowthLead(
    client.email,
    {
      paymentStatus: "rejected",
      paymentLinkId: link.id,
      paymentRejectedAt: nowIso,
    },
    "Reintentar pago de configuración inicial",
  );
  return { ok: true, clientId: client.id, linkId: link.id };
}
