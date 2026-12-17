import { db } from "@saasfly/db-core";
import { marketingLeads, projects } from "@saasfly/db-core/schema";
import { eq } from "@saasfly/db-core";
import { HermesOutboundDispatcher, type OutboundDispatchResult } from "./HermesOutboundDispatcher";

/**
 * Solicitud gobernada de outreach de Hermes para un lead de Growth OS.
 *
 * Contrato multi-tenant (fuente única para Growth UI, API y automatizaciones):
 *  - El lead pertenece al proyecto indicado (nunca se confía en otro tenant).
 *  - Exige consentimiento explícito (`marketing_leads.consent = true`) y canal
 *    telefónico; un lead existente no implica permiso de contacto.
 *  - `HITL` es la acción humana explícita desde Growth OS.
 *  - `AUTO_CONSENTED` sólo se permite si el tenant lo declaró en
 *    `projects.tenantRuntimeConfig.outreachPolicy.mode = 'AUTO_CONSENTED'` y
 *    habilitó el canal en `.channels` (p. ej. `['whatsapp']`).
 *  - El envío real lo hace `HermesOutboundDispatcher` con su lease atómico,
 *    idempotencia y auditoría ya existentes.
 */

export type LeadOutreachPolicyMode = "MANUAL_ONLY" | "AUTO_CONSENTED";
export type LeadOutreachRequestMode = "HITL" | "AUTO_CONSENTED";

export interface LeadOutreachPolicy {
  mode: LeadOutreachPolicyMode;
  channels: string[];
}

export type LeadOutreachRequestResult =
  | {
      ok: true;
      leadId: string;
      projectSlug: string;
      policyMode: LeadOutreachPolicyMode;
      dispatch: OutboundDispatchResult;
    }
  | {
      ok: false;
      code: string;
      status: number;
      message: string;
    };

export function resolveLeadOutreachPolicy(tenantRuntimeConfig: unknown): LeadOutreachPolicy {
  const config =
    tenantRuntimeConfig && typeof tenantRuntimeConfig === "object"
      ? (tenantRuntimeConfig as Record<string, unknown>)
      : {};
  const rawPolicy =
    config.outreachPolicy && typeof config.outreachPolicy === "object"
      ? (config.outreachPolicy as Record<string, unknown>)
      : {};
  const mode: LeadOutreachPolicyMode =
    rawPolicy.mode === "AUTO_CONSENTED" ? "AUTO_CONSENTED" : "MANUAL_ONLY";
  const channels = Array.isArray(rawPolicy.channels)
    ? rawPolicy.channels
        .filter((channel): channel is string => typeof channel === "string")
        .map((channel) => channel.trim().toLowerCase())
        .filter(Boolean)
    : [];
  return { mode, channels };
}

export async function requestLeadOutreach(input: {
  leadId: string;
  projectId: number;
  actorId: string;
  mode?: LeadOutreachRequestMode;
}): Promise<LeadOutreachRequestResult> {
  const mode = input.mode ?? "HITL";
  const leadId = String(input.leadId || "").trim();
  if (!leadId || !Number.isFinite(input.projectId)) {
    return { ok: false, code: "INVALID_INPUT", status: 400, message: "leadId y projectId son obligatorios." };
  }

  const [lead] = await db
    .select({
      id: marketingLeads.id,
      projectId: marketingLeads.projectId,
      consent: marketingLeads.consent,
      phoneNumber: marketingLeads.phoneNumber,
      isDeleted: marketingLeads.isDeleted,
    })
    .from(marketingLeads)
    .where(eq(marketingLeads.id, leadId))
    .limit(1);

  if (!lead || lead.isDeleted || lead.projectId !== input.projectId) {
    return { ok: false, code: "LEAD_NOT_FOUND", status: 404, message: "Lead no encontrado en esta organización." };
  }

  if (!lead.consent) {
    return {
      ok: false,
      code: "CONSENT_REQUIRED",
      status: 409,
      message: "El lead no tiene consentimiento registrado para contacto. Guárdalo antes de enviarlo a Hermes.",
    };
  }

  if (!lead.phoneNumber || !lead.phoneNumber.trim()) {
    return {
      ok: false,
      code: "PHONE_REQUIRED",
      status: 409,
      message: "El lead no tiene teléfono/WhatsApp para que Hermes inicie el contacto.",
    };
  }

  const [project] = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      tenantRuntimeConfig: projects.tenantRuntimeConfig,
    })
    .from(projects)
    .where(eq(projects.id, input.projectId))
    .limit(1);

  if (!project) {
    return { ok: false, code: "PROJECT_NOT_FOUND", status: 404, message: "Organización no encontrada." };
  }

  const policy = resolveLeadOutreachPolicy(project.tenantRuntimeConfig);
  if (mode === "AUTO_CONSENTED") {
    if (policy.mode !== "AUTO_CONSENTED") {
      return {
        ok: false,
        code: "OUTREACH_POLICY_DENIED",
        status: 403,
        message: "La organización no tiene habilitado outreach automático; usa la acción HITL.",
      };
    }
    if (!policy.channels.includes("whatsapp")) {
      return {
        ok: false,
        code: "CHANNEL_NOT_ALLOWED",
        status: 403,
        message: "La política de la organización no habilita WhatsApp para outreach automático.",
      };
    }
  } else if (policy.channels.length > 0 && !policy.channels.includes("whatsapp")) {
    return {
      ok: false,
      code: "CHANNEL_NOT_ALLOWED",
      status: 403,
      message: "La política de la organización no habilita WhatsApp como canal de contacto.",
    };
  }

  const dispatch = await HermesOutboundDispatcher.handleNewLeadIntake(lead.id);
  if (!dispatch.success) {
    return {
      ok: false,
      code: "OUTREACH_FAILED",
      status: 502,
      message: dispatch.error || "Hermes no pudo iniciar el contacto.",
    };
  }

  try {
    await db
      .update(marketingLeads)
      .set({
        lastAction: dispatch.deduplicated ? "hermes_outreach_deduplicated" : "hermes_outreach_dispatched",
        updatedAt: new Date(),
      })
      .where(eq(marketingLeads.id, lead.id));
  } catch (error) {
    console.warn(
      "[lead-outreach] No se pudo actualizar lastAction:",
      error instanceof Error ? error.message : error,
    );
  }

  return {
    ok: true,
    leadId: lead.id,
    projectSlug: project.slug,
    policyMode: policy.mode,
    dispatch,
  };
}
