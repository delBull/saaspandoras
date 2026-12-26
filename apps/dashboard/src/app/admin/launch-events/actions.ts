'use server';

import { revalidatePath } from 'next/cache';
import { getNexusAuthContext, resolveEffectivePermissions } from '@saasfly/shared';
import {
  getLaunchEvent,
  isLaunchEventId,
  markPublished,
  type LaunchEvent,
} from '@/lib/marketing/launches';

const LAUNCH_ORG = 'pandoras';

type Gate =
  | { ok: true; actor: string }
  | { ok: false; error: string };

/**
 * La autoridad se resuelve en servidor en cada invocación: la sesión de wallet
 * del admin y el permiso `marketing.manage`. Un botón de Discord sólo es un
 * enlace al navegador; no concede autoridad por sí mismo.
 */
async function requireLaunchAdmin(): Promise<Gate> {
  const hdrs = await import('next/headers').then((m) => m.headers());
  const auth = await getNexusAuthContext(hdrs);
  if (!auth.isAuthenticated) {
    return { ok: false, error: 'Se requiere sesión de administrador.' };
  }
  const perms = resolveEffectivePermissions(
    (auth.role ?? 'VIEWER') as any,
    (auth.permissions ?? {}) as unknown as Record<string, boolean>,
    'ADMIN',
  );
  if (perms['marketing.manage'] !== true) {
    return { ok: false, error: `El rol '${auth.role}' no puede gestionar lanzamientos.` };
  }
  const identity = (auth.email ?? auth.wallet ?? auth.role ?? 'unknown').toString().toLowerCase();
  return { ok: true, actor: `admin:${identity}` };
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export type LaunchActionResult =
  | { success: true; message: string; event: LaunchEvent }
  | { success: false; error: string };

export async function confirmLaunchPublished(
  eventId: string,
  publishedUrl?: string,
): Promise<LaunchActionResult> {
  const gate = await requireLaunchAdmin();
  if (!gate.ok) return { success: false, error: gate.error };
  if (!isLaunchEventId(eventId)) {
    return { success: false, error: 'Evento inválido.' };
  }

  const cleanUrl = typeof publishedUrl === 'string' ? publishedUrl.trim() : '';
  if (cleanUrl && (!isHttpUrl(cleanUrl) || cleanUrl.length > 2048)) {
    return { success: false, error: 'La URL publicada debe ser http(s) y menor a 2048 caracteres.' };
  }

  try {
    const updated = await markPublished(LAUNCH_ORG, eventId, {
      url: cleanUrl || null,
      status: 'published',
    });
    if (!updated) {
      return { success: false, error: "Evento no encontrado en la agenda de Pandora's." };
    }
    revalidatePath('/admin/launch-events');
    revalidatePath('/portal/pandoras/calendar');
    return {
      success: true,
      message: `Marcado como publicado: ${updated.title}`,
      event: updated,
    };
  } catch (error) {
    console.error('[admin/launch-events] confirmLaunchPublished falló:', gate.actor, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'No se pudo actualizar el evento.',
    };
  }
}

export async function skipLaunchEvent(
  eventId: string,
  reason?: string,
): Promise<LaunchActionResult> {
  const gate = await requireLaunchAdmin();
  if (!gate.ok) return { success: false, error: gate.error };
  if (!isLaunchEventId(eventId)) {
    return { success: false, error: 'Evento inválido.' };
  }

  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 400) : '';
  try {
    const existing = await getLaunchEvent(LAUNCH_ORG, eventId);
    if (!existing) {
      return { success: false, error: "Evento no encontrado en la agenda de Pandora's." };
    }
    const notes = cleanReason
      ? [existing.notes, `[admin] Saltado: ${cleanReason}`].filter(Boolean).join('\n')
      : null;
    const updated = await markPublished(LAUNCH_ORG, eventId, {
      status: 'skipped',
      notes,
    });
    if (!updated) {
      return { success: false, error: "Evento no encontrado en la agenda de Pandora's." };
    }
    revalidatePath('/admin/launch-events');
    revalidatePath('/portal/pandoras/calendar');
    return {
      success: true,
      message: `Marcado como saltado: ${updated.title}`,
      event: updated,
    };
  } catch (error) {
    console.error('[admin/launch-events] skipLaunchEvent falló:', gate.actor, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'No se pudo actualizar el evento.',
    };
  }
}
