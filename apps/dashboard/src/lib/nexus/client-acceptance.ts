import crypto from "node:crypto";
import { db } from "@saasfly/db-core";
import { clients, marketingLeads, nexusDealAuditEvents, projects } from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import { sendDealRoomAlert } from "@saasfly/nexus-deals-sdk";
import {
  processClientOnboardingEmails,
  scheduleClientOnboardingEmails,
  type ScheduledOnboardingEmails,
} from "./client-onboarding-emails";

/**
 * Flujo post-aceptación de una propuesta (`PROPOSAL` firmada en el Deal Room).
 *
 * Un solo lugar, idempotente, para que el cliente que acepta:
 *  1. Quede guardado oficialmente como cliente (`clients.status = closed_won`
 *     con metadata de aceptación, deal y firma).
 *  2. Se sume al pipeline de Growth OS de Pandora's (`projects.slug='pandoras'`)
 *     para seguimiento comercial.
 *  3. Reciba la insignia de adquisición y los correos de bienvenida + segundo
 *     correo con cuestionario (programado en `client_onboarding_emails`).
 *  4. Genere un aviso claro al operador por Discord.
 *
 * No envía nada si el evento ya fue procesado para ese `dealPublicId` y correo.
 */

const BADGE = {
  id: "cliente-pandoras",
  title: "Cliente Pandora's · Miembro Fundador 2026",
  imageUrl: "https://dash.pandoras.finance/badges/cliente-pandoras.png",
} as const;

export interface ClientAcceptanceInput {
  room: {
    id: string;
    publicId: string;
    kind: string;
    status: string;
    title?: string | null;
    counterparty?: string | null;
    company?: string | null;
    summary?: string | null;
    createdBy?: string | null;
  };
  signerEmail: string;
  name: string;
  phone?: string | null;
  company?: string | null;
  role?: string | null;
  wallet?: string | null;
  signature?: string | null;
  signedAt?: Date | null;
  /** `visual_proposal`: aceptación desde la propuesta pública, antes de firmar en el Deal Room. */
  via?: "visual_proposal" | "deal_room_signature";
}

export interface ClientAcceptanceResult {
  applied: boolean;
  alreadyProcessed: boolean;
  clientId: string | null;
  growthLeadId: string | null;
  onboarding: ScheduledOnboardingEmails | null;
  badgeIssued: boolean;
  welcomeEmailSent: boolean;
}

function normalizeEmail(value: string): string {
  return String(value || "").trim().toLowerCase();
}

export async function handleClientAcceptance(
  input: ClientAcceptanceInput,
): Promise<ClientAcceptanceResult> {
  const empty: ClientAcceptanceResult = {
    applied: false,
    alreadyProcessed: false,
    clientId: null,
    growthLeadId: null,
    onboarding: null,
    badgeIssued: false,
    welcomeEmailSent: false,
  };

  const via = input.via ?? "deal_room_signature";
  const isVisual = via === "visual_proposal";

  if (input.room.kind !== "PROPOSAL") return empty;
  // Aceptación normal: todos los firmantes firmaron (SIGNED). La propuesta
  // visual puede aceptarse antes de la firma; después la firma completa metadata.
  if (!isVisual && input.room.status !== "SIGNED") return empty;

  const email = normalizeEmail(input.signerEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return empty;

  const now = input.signedAt ?? new Date();
  const nowIso = now.toISOString();
  const [existingClient] = await db
    .select()
    .from(clients)
    .where(eq(clients.email, email))
    .limit(1);

  const previousMeta = (existingClient?.metadata as Record<string, unknown> | null) ?? {};
  const previousAcceptance = (previousMeta.clientAcceptance as Record<string, unknown> | null) ?? null;
  if (previousAcceptance && previousAcceptance.dealPublicId === input.room.publicId) {
    // Si la aceptación visual ya existía y ahora llega la firma del Deal Room,
    // completar la evidencia de firma sin duplicar correos ni el alta en Growth.
    if (!isVisual && existingClient) {
      try {
        await db
          .update(clients)
          .set({
            status: "closed_won",
            metadata: {
              ...previousMeta,
              clientAcceptance: {
                ...previousAcceptance,
                signed: true,
                signedAt: now.toISOString(),
                signature: input.signature ? input.signature.slice(0, 64) : previousAcceptance.signature ?? null,
                wallet: input.wallet ?? previousAcceptance.wallet ?? null,
                signerName: input.name || previousAcceptance.signerName || null,
                signerRole: input.role ?? previousAcceptance.signerRole ?? null,
              },
            },
            updatedAt: now,
          })
          .where(eq(clients.id, existingClient.id));
      } catch (error) {
        console.warn("[ClientAcceptance] No se pudo guardar la firma sobre la aceptación visual:", error);
      }
    }
    return {
      ...empty,
      alreadyProcessed: true,
      clientId: existingClient?.id ?? null,
      growthLeadId: typeof previousAcceptance.growthLeadId === "string" ? previousAcceptance.growthLeadId : null,
      badgeIssued: Boolean(previousAcceptance.badge),
    };
  }

  const displayName =
    input.company?.trim() ||
    existingClient?.name ||
    input.name ||
    input.room.company ||
    input.room.counterparty ||
    email;
  const contactName = input.name?.trim() || displayName;
  const phone = input.phone?.trim() || existingClient?.phone || null;
  const wallet =
    input.wallet && !input.wallet.includes("@") ? input.wallet.toLowerCase() : existingClient?.walletAddress ?? null;

  const acceptance = {
    status: "ACCEPTED" as const,
    dealPublicId: input.room.publicId,
    dealRoomId: input.room.id,
    proposalTitle: input.room.title ?? null,
    acceptedAt: nowIso,
    signerName: contactName,
    signerRole: input.role ?? null,
    signature: input.signature ? input.signature.slice(0, 64) : null,
    wallet,
    source: isVisual ? "visual_proposal_acceptance" : "deal_room_signature",
    signed: !isVisual,
    signedAt: isVisual ? null : nowIso,
    visualAcceptedAt: isVisual ? nowIso : null,
    badge: BADGE,
    growthLeadId: null as string | null,
  };

  let clientId: string;
  if (existingClient) {
    clientId = existingClient.id;
    await db
      .update(clients)
      .set({
        name: existingClient.name || displayName,
        phone: existingClient.phone || phone,
        walletAddress: existingClient.walletAddress || wallet,
        status: "closed_won",
        package: "growth-managed-90d",
        source:
          existingClient.source && existingClient.source !== "manual"
            ? existingClient.source
            : isVisual
              ? "visual_proposal_acceptance"
              : "deal_room_acceptance",
        metadata: {
          ...previousMeta,
          dealPublicId: input.room.publicId,
          dealRoomId: input.room.id,
          presentationId: previousMeta.presentationId ?? "celeste",
          clientAcceptance: acceptance,
          badge: BADGE,
        },
        notes: input.room.summary?.trim() || existingClient.notes,
        updatedAt: now,
      })
      .where(eq(clients.id, existingClient.id));
  } else {
    clientId = crypto.randomUUID();
    await db.insert(clients).values({
      id: clientId,
      email,
      name: displayName,
      phone,
      walletAddress: wallet,
      status: "closed_won",
      source: isVisual ? "visual_proposal_acceptance" : "deal_room_acceptance",
      package: "growth-managed-90d",
      metadata: {
        dealPublicId: input.room.publicId,
        dealRoomId: input.room.id,
        clientAcceptance: acceptance,
        badge: BADGE,
      },
      notes: input.room.summary?.trim() || `Cliente aceptado desde ${input.room.publicId}`,
      updatedAt: now,
    });
  }

  // 2) Alta en Growth OS de Pandora's (pipeline del proyecto `pandoras`).
  let growthLeadId: string | null = null;
  try {
    const [pandoras] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, "pandoras"))
      .limit(1);

    if (pandoras) {
      const [existingLead] = await db
        .select()
        .from(marketingLeads)
        .where(
          and(
            eq(marketingLeads.projectId, pandoras.id),
            eq(marketingLeads.email, email),
          ),
        )
        .limit(1);

      const previousLeadMeta = (existingLead?.metadata as Record<string, unknown> | null) ?? {};
      const previousLeadContext = (existingLead?.contactContext as Record<string, unknown> | null) ?? {};
      const leadSource = isVisual ? "visual_proposal_acceptance" : "deal_room_acceptance";
      const hermesNarrative = isVisual
        ? `Cliente aceptó la propuesta visual ${input.room.title ?? ""} (${input.room.publicId}) el ${nowIso}. Próximo paso: firma en Deal Room, pago de configuración inicial y onboarding.`
        : `Cliente aceptó la propuesta ${input.room.title ?? ""} (${input.room.publicId}) el ${nowIso}. Próximo paso: onboarding, cuestionario y accesos.`;
      const leadNextStep = isVisual
        ? "Firma en Deal Room y pago de configuración inicial"
        : "Onboarding cliente: cuestionario, accesos y kickoff";
      const growthMeta = {
        ...previousLeadMeta,
        source: leadSource,
        clientId,
        dealPublicId: input.room.publicId,
        dealRoomId: input.room.id,
        proposalTitle: input.room.title ?? null,
        clientAcceptanceStatus: "ACCEPTED",
        acceptedAt: nowIso,
        package: "growth-managed-90d",
        product: "GROWTH_OS",
        productFamily: "GROWTH_OS",
        tags: Array.from(
          new Set([
            ...(Array.isArray(previousLeadMeta.tags) ? previousLeadMeta.tags.filter((t): t is string => typeof t === "string") : []),
            "CLIENTE",
            "PROPUESTA_ACEPTADA",
            "B2B_GROWTH",
          ]),
        ),
        badge: BADGE,
      };
      const nextStepDueAt = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

      const [upserted] = await db
        .insert(marketingLeads)
        .values({
          projectId: pandoras.id,
          ownerContext: "pandora",
          scope: "b2b",
          leadType: "client",
          email,
          name: existingLead?.name || displayName,
          phoneNumber: existingLead?.phoneNumber || phone,
          walletAddress: existingLead?.walletAddress || wallet,
          status: "active",
          intent: "invest",
          source: leadSource,
          contactContext: {
            ...previousLeadContext,
            entrypoint: leadSource,
            dealPublicId: input.room.publicId,
            hermesNarrative,
            notes: input.room.summary ?? null,
          },
          score: 95,
          quality: "high",
          metadata: growthMeta,
          consent: existingLead?.consent ?? false,
          productFamily: "GROWTH_OS",
          product: "GROWTH_OS",
          crmStage: "CLOSED_WON",
          nextStep: leadNextStep,
          nextStepDueAt,
          lastEngagementAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [marketingLeads.projectId, marketingLeads.email],
          set: {
            status: "active",
            intent: "invest",
            source: leadSource,
            score: 95,
            quality: "high",
            metadata: growthMeta,
            contactContext: {
              ...previousLeadContext,
              entrypoint: leadSource,
              dealPublicId: input.room.publicId,
              hermesNarrative,
              notes: input.room.summary ?? null,
            },
            productFamily: "GROWTH_OS",
            product: "GROWTH_OS",
            crmStage: "CLOSED_WON",
            nextStep: leadNextStep,
            nextStepDueAt,
            lastEngagementAt: now,
            updatedAt: now,
          },
        })
        .returning({ id: marketingLeads.id });

      growthLeadId = upserted?.id ? String(upserted.id) : existingLead?.id ? String(existingLead.id) : null;
    } else {
      console.error("[ClientAcceptance] No existe el proyecto 'pandoras' para el alta en Growth OS.");
    }
  } catch (error) {
    console.error(
      "[ClientAcceptance] No se pudo crear el lead en Growth OS:",
      error instanceof Error ? error.message : error,
    );
  }

  // Persistir el growthLeadId en la metadata del cliente y en la aceptación.
  acceptance.growthLeadId = growthLeadId;
  try {
    const [freshClient] = await db.select({ metadata: clients.metadata }).from(clients).where(eq(clients.id, clientId)).limit(1);
    const freshMeta = (freshClient?.metadata as Record<string, unknown> | null) ?? {};
    await db
      .update(clients)
      .set({
        metadata: {
          ...freshMeta,
          clientAcceptance: { ...acceptance, growthLeadId },
          growthLeadId,
        },
        updatedAt: new Date(),
      })
      .where(eq(clients.id, clientId));
  } catch (error) {
    console.warn("[ClientAcceptance] No se pudo actualizar metadata con growthLeadId:", error);
  }

  // 3) Programar correos de onboarding y enviar bienvenida inmediatamente.
  let onboarding: ScheduledOnboardingEmails | null = null;
  let welcomeEmailSent = false;
  try {
    onboarding = await scheduleClientOnboardingEmails(
      {
        dealPublicId: input.room.publicId,
        roomId: input.room.id,
        clientId,
        recipientEmail: email,
        recipientName: contactName,
        company: displayName,
        dealTitle: input.room.title ?? null,
        summary: input.room.summary ?? null,
        metadata: { clientId, growthLeadId, badge: BADGE.id, via },
      },
      now,
    );
    const emailResult = await processClientOnboardingEmails({
      now,
      limit: 2,
      dealPublicId: input.room.publicId,
      recipientEmail: email,
      kind: "welcome",
    });
    welcomeEmailSent = Boolean(emailResult && emailResult.sent > 0);
  } catch (error) {
    console.error(
      "[ClientAcceptance] No se pudieron programar/enviar los correos de onboarding:",
      error instanceof Error ? error.message : error,
    );
  }

  // 4) Audit trail y aviso enriquecido al operador por Discord.
  try {
    await db.insert(nexusDealAuditEvents).values({
      roomId: input.room.id,
      actor: contactName,
      action: isVisual ? "Client accepted via visual proposal · Growth OS + onboarding" : "Client accepted · Growth OS + onboarding",
      detail: `via=${via} · cliente=${clientId} · growthLead=${growthLeadId ?? "—"} · insignia=${BADGE.id} · bienvenida=${onboarding?.welcomeId ?? "—"} (${welcomeEmailSent ? "enviada" : "pendiente"}) · cuestionario=${onboarding?.questionnaireId ?? "—"} (${onboarding?.questionnaireDueAt ?? "—"})`,
      at: new Date(),
    });
  } catch (error) {
    console.warn("[ClientAcceptance] No se pudo escribir el evento de auditoría:", error);
  }

  try {
    await sendDealRoomAlert({
      roomLabel: `${input.room.publicId} · ${input.room.counterparty ?? displayName}`,
      action: isVisual ? "Propuesta aceptada en propuesta visual · cliente activo" : "Propuesta aceptada · cliente activo",
      actor: `${contactName}${input.role ? ` (${input.role})` : ""}`,
      detail: [
        `${email} aceptó la propuesta (${isVisual ? "propuesta visual" : "firma en Deal Room"}).`,
        `Cliente: ${clientId}`,
        `Growth OS (pandoras): ${growthLeadId ?? "no creado"}`,
        `Insignia emitida: ${BADGE.title}`,
        `Bienvenida: ${welcomeEmailSent ? "enviada" : "pendiente"}`,
        `Cuestionario: programado para ${onboarding?.questionnaireDueAt ?? "—"}`,
        ...(isVisual ? ["Siguiente paso: firma en Deal Room y pago de configuración inicial."] : []),
      ].join(" · "),
    });
  } catch (error) {
    console.warn("[ClientAcceptance] Discord alert falló:", error);
  }

  return {
    applied: true,
    alreadyProcessed: false,
    clientId,
    growthLeadId,
    onboarding,
    badgeIssued: true,
    welcomeEmailSent,
  };
}
