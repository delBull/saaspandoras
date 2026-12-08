'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { db } from '@saasfly/db';
import { nexusAuditEvents, projects } from '@saasfly/db/schema';
import { eq, sql } from '@saasfly/db-core';
import { getNexusAuthContext } from '@saasfly/shared';
import { requireNexusAdmin } from '@saasfly/hermes-core/src/nexus/collaborators-service';
import { DashApi } from '@/lib/dash-api';
import {
  AUTONOMY_PRESETS,
  autonomyFor,
  isAutonomyPreset,
  normalizeOrgSlug,
  resolveAutonomy,
  type AutonomyPreset,
} from '@/lib/governance/autonomy';
import { resolveEmailIdentity } from '@/lib/email/identity';

export type CommandResult = 
  | { success: true }
  | { success: false; code: string; message: string };

export async function getOrganizationOverview(requestedOrganizationId: string) {
  return await DashApi.controlPlane.getOverview(requestedOrganizationId);
}

export async function getActiveMissions(requestedOrganizationId: string) {
  await DashApi.controlPlane.getOverview(requestedOrganizationId);
  return { missions: [] };
}

export async function getPendingIntents(requestedOrganizationId: string) {
  const pendingIntents = await DashApi.controlPlane.getPendingIntents(requestedOrganizationId);
  return { pendingIntents };
}

export async function getMissionAuditTrail(_requestedOrganizationId: string, _missionId?: string) {
  return await Promise.resolve({ auditTrail: [] });
}

// ============================================================================
// COMMANDS
// ============================================================================

export async function approveIntent(requestedOrganizationId: string, intentId: string, reason: string): Promise<CommandResult> {
  try {
    await DashApi.controlPlane.approveIntent(requestedOrganizationId, intentId, reason);
    
    try {
      revalidatePath(`/growth-os/organizations/${requestedOrganizationId}/governance`);
    } catch {
      // revalidatePath skipped in non-web contexts
    }
    
    return { success: true };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(`[ServerAction] approveIntent error:`, err);
    return { success: false, code: 'ERROR', message: err.message || 'Failed to approve intent' };
  }
}

export async function rejectIntent(requestedOrganizationId: string, intentId: string, reason: string): Promise<CommandResult> {
  try {
    await DashApi.controlPlane.rejectIntent(requestedOrganizationId, intentId, reason);
    
    try {
      revalidatePath(`/growth-os/organizations/${requestedOrganizationId}/governance`);
    } catch {
      // revalidatePath skipped in non-web contexts
    }
    
    return { success: true };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(`[ServerAction] rejectIntent error:`, err);
    return { success: false, code: 'ERROR', message: err.message || 'Failed to reject intent' };
  }
}

export async function createEmailCampaignAction(payload: {
  organizationSlug: string;
  name: string;
  templateId?: string;
  subject?: string;
  scheduledAt?: string;
}): Promise<CommandResult> {
  try {
    await DashApi.growth.createEmailCampaign({
      organizationId: `org_${payload.organizationSlug}`,
      name: payload.name,
      templateId: payload.templateId,
      subject: payload.subject,
      scheduledAt: payload.scheduledAt,
    });

    try {
      revalidatePath(`/growth-os/organizations/${payload.organizationSlug}/email`);
    } catch (_e) {
      // revalidatePath skipped in non-web contexts
    }

    return { success: true };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(`[ServerAction] createEmailCampaignAction error:`, err);
    return { success: false, code: 'ERROR', message: err.message || 'Failed to create campaign' };
  }
}

export async function createMarketAttackDraftAction(payload: {
  organizationSlug: string;
  name: string;
  hook: string;
  script: string;
  cta: string;
  platform?: string;
  angle?: string;
  emotion?: string;
  mechanism?: string;
}): Promise<CommandResult> {
  try {
    const { tryResolvePortalContext } = await import('@/lib/portal/resolve-portal-context');
    const { CampaignDomainService } = await import('@/lib/marketing/campaigns.service');

    const portalCtx = await tryResolvePortalContext(payload.organizationSlug);
    if (!portalCtx) {
      return { success: false, code: 'NOT_FOUND', message: 'Contexto de organización no encontrado' };
    }

    const service = new CampaignDomainService(portalCtx.tenant);
    const draftRes = await service.createDemandDraft({
      hook: payload.hook,
      script: payload.script,
      cta: payload.cta,
      angle: payload.angle,
      emotion: payload.emotion,
      mechanism: payload.mechanism,
    });

    if (draftRes.success && draftRes.draft?.id) {
      await service.launchCampaign({
        draftId: draftRes.draft.id,
        name: payload.name,
        platform: payload.platform || 'multi',
      });
    }

    try {
      revalidatePath(`/growth-os/organizations/${payload.organizationSlug}/growth/market-attack`);
    } catch (_e) {
      // revalidatePath skipped in non-web contexts
    }

    return { success: true };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(`[ServerAction] createMarketAttackDraftAction error:`, err);
    return { success: false, code: 'ERROR', message: err.message || 'Error al desplegar draft de demanda' };
  }
}

// ============================================================================
// AUTONOMÍA DEL TENANT (lectura y cambio del preset)
// ============================================================================

export type TenantAutonomyView = {
  organizationSlug: string;
  preset: AutonomyPreset;
  presets: readonly AutonomyPreset[];
  requireApprovalFor: string[];
  requireProactiveApproval: boolean;
  /** `tenant` si está declarado; `default` si se aplica strict por ausencia. */
  source: string;
  canEdit: boolean;
  actorRole: string | null;
  emailIdentity: {
    from: string;
    status: string;
    source: string;
    note?: string;
  };
};

/** Lee el preset efectivo del tenant y su identidad de envío. */
export async function getTenantAutonomyAction(
  organizationSlug: string,
): Promise<TenantAutonomyView | null> {
  try {
    const authed = await requireNexusAdmin();
    if (!authed) return null;

    const auth = await getNexusAuthContext((await headers()) as unknown as Headers, null, 'NEXUS');
    const autonomy = await resolveAutonomy(organizationSlug);
    const emailIdentity = await resolveEmailIdentity(organizationSlug);

    return {
      organizationSlug: normalizeOrgSlug(organizationSlug),
      preset: autonomy.preset,
      presets: AUTONOMY_PRESETS,
      requireApprovalFor: autonomy.requireApprovalFor,
      requireProactiveApproval: autonomy.requireProactiveApproval,
      source: autonomy.source,
      canEdit: auth.role === 'SUPER_ADMIN',
      actorRole: auth.role,
      emailIdentity: {
        from: emailIdentity.from,
        status: emailIdentity.status,
        source: emailIdentity.source,
        ...(emailIdentity.note ? { note: emailIdentity.note } : {}),
      },
    };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error('[ServerAction] getTenantAutonomyAction error:', err);
    return null;
  }
}

/**
 * Cambia el preset de autonomía de un tenant.
 *
 * Sólo SUPER_ADMIN. Cada cambio queda en `nexus_audit_events` con el estado
 * anterior y el nuevo: bajar la autonomía de un tenant es una mutación de
 * gobernanza, no de operación, y tiene que ser reconstruible.
 */
export async function setTenantAutonomyAction(
  organizationSlug: string,
  preset: string,
  note?: string,
): Promise<CommandResult> {
  if (!isAutonomyPreset(preset)) {
    return { success: false, code: 'INVALID_PRESET', message: `Preset no válido: ${preset}` };
  }

  try {
    const authed = await requireNexusAdmin();
    if (!authed) {
      return { success: false, code: 'FORBIDDEN', message: 'Se requiere sesión de administración.' };
    }

    const auth = await getNexusAuthContext((await headers()) as unknown as Headers, null, 'NEXUS');
    if (auth.role !== 'SUPER_ADMIN') {
      return {
        success: false,
        code: 'FORBIDDEN',
        message: 'Sólo SUPER_ADMIN puede cambiar la autonomía de un tenant.',
      };
    }
    if (!auth.collaboratorId) {
      // Sin actor identificable no hay auditoría posible: se falla cerrado.
      return {
        success: false,
        code: 'NO_ACTOR_IDENTITY',
        message: 'Tu sesión no tiene identidad de colaborador; no se puede auditar el cambio.',
      };
    }

    const slug = normalizeOrgSlug(organizationSlug);
    const [row] = await db
      .select({ tenantRuntimeConfig: projects.tenantRuntimeConfig })
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    if (!row) {
      return { success: false, code: 'NOT_FOUND', message: `No existe el tenant ${slug}.` };
    }

    // Ausencia de preset = strict. Así el "antes" del audit nunca miente.
    const previous = (row.tenantRuntimeConfig as any)?.autonomy?.preset ?? 'strict';
    if (previous === preset) {
      return { success: true };
    }

    const next = autonomyFor(preset, 'tenant');
    const patch = {
      autonomy: {
        preset,
        updatedBy: auth.email ?? auth.wallet ?? `collaborator:${auth.collaboratorId}`,
        updatedAt: new Date().toISOString(),
        note: typeof note === 'string' ? note.trim().slice(0, 280) : null,
      },
    };

    await db
      .update(projects)
      .set({
        tenantRuntimeConfig: sql`coalesce(${projects.tenantRuntimeConfig}, '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb`,
      })
      .where(eq(projects.slug, slug));

    await db.insert(nexusAuditEvents).values({
      actorIdentityId: auth.collaboratorId,
      canonicalOrgId: `org_${slug}`,
      eventType: 'TENANT_AUTONOMY_CHANGED',
      resourceType: 'tenant',
      resourceId: slug,
      action: 'SET_AUTONOMY',
      previousState: { preset: previous },
      newState: {
        preset,
        requireApprovalFor: next.requireApprovalFor,
        requireProactiveApproval: next.requireProactiveApproval,
      },
      result: 'SUCCESS',
    });

    try {
      revalidatePath(`/growth-os/organizations/${slug}/governance`);
    } catch {
      // revalidatePath skipped in non-web contexts
    }

    return { success: true };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error('[ServerAction] setTenantAutonomyAction error:', err);
    return { success: false, code: 'ERROR', message: err.message || 'No se pudo guardar el preset' };
  }
}
