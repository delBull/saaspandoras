'use server';

import { revalidatePath } from 'next/cache';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import {
  applyCloserOwnerActionById,
  type CloserOwnerAction,
} from '@/lib/whatsapp/closer-store';

export type CloserActionResult =
  | { ok: true; status: string; scheduled: number; blockReason: string | null }
  | { ok: false; error: string };

const ACTIONS: CloserOwnerAction[] = ['pause', 'resume', 'opt_out', 'reactivate'];

/**
 * Acciones humanas sobre el cerrador de un lead.
 *
 * Autoridad:
 * - La sesión del portal acota la organización; el tenant se resuelve en
 *   servidor (`portalCtx.tenant.organizationSlug`), nunca del body.
 * - `pause` / `resume` / `opt_out`: owner o admin.
 * - `reactivate`: sólo owner (el opt-out es pegajoso).
 * - El cliente sólo propone `leadRowId`; el teléfono se resuelve en DB dentro
 *   del scope del tenant.
 */
export async function closerOwnerActionAction(input: {
  organizationSlug: string;
  leadRowId: string;
  action: CloserOwnerAction;
}): Promise<CloserActionResult> {
  try {
    const portalCtx = await tryResolvePortalContext(String(input?.organizationSlug ?? ''));
    if (!portalCtx) return { ok: false, error: 'FORBIDDEN' };

    const role = portalCtx.tenant.role;
    if (role !== 'owner' && role !== 'admin') {
      return { ok: false, error: 'FORBIDDEN_ROLE' };
    }
    if (!ACTIONS.includes(input.action)) {
      return { ok: false, error: 'VALIDATION_ERROR' };
    }
    if (input.action === 'reactivate' && role !== 'owner') {
      return { ok: false, error: 'FORBIDDEN_ROLE' };
    }

    const leadRowId = String(input?.leadRowId ?? '').trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leadRowId)) {
      return { ok: false, error: 'VALIDATION_ERROR' };
    }

    const tenantSlug = normalizeOrgSlug(portalCtx.tenant.organizationSlug);
    const result = await applyCloserOwnerActionById({
      tenantSlug,
      leadRowId,
      action: input.action,
    });

    revalidatePath(`/portal/${input.organizationSlug}/closer`);
    if (portalCtx.tenant.organizationSlug) {
      revalidatePath(`/portal/${portalCtx.tenant.organizationSlug}/closer`);
    }
    return { ok: true, ...result };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[closer/action]', message);
    if (message.startsWith('VALIDATION_ERROR')) return { ok: false, error: 'VALIDATION_ERROR' };
    if (message.startsWith('NOT_FOUND')) return { ok: false, error: 'NOT_FOUND' };
    return { ok: false, error: 'ACTION_FAILED' };
  }
}
