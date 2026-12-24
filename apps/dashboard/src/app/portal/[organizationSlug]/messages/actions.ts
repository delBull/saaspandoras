'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq, sql } from '@saasfly/db-core';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { resolveTenantMessages, type MessageField } from '@/lib/growth/messages';

export type SaveResult = { ok: true } | { ok: false; error: string };

const FIELDS: MessageField[] = ['firstResponse', 'followUp', 'closeWhatsApp', 'signature'];
const MAX_LEN = 900;

/**
 * Guarda las plantillas de mensaje del tenant.
 *
 * Autoridad: la sesión del portal, que ya está acotada a la organización. El
 * tenant define cómo habla su Hermes; Hermes sólo propone variantes.
 */
export async function saveTenantMessagesAction(
  organizationSlug: string,
  values: Partial<Record<MessageField, string>>,
): Promise<SaveResult> {
  const slug = normalizeOrgSlug(organizationSlug);

  try {
    const portalCtx = await tryResolvePortalContext(slug);
    if (!portalCtx) return { ok: false, error: 'FORBIDDEN' };
    if (!portalCtx.tenant.permissions.includes('growth.content') && !portalCtx.tenant.permissions.includes('settings.write')) {
      return { ok: false, error: 'FORBIDDEN_PERMISSION' };
    }

    const patch: Partial<Record<MessageField, string>> = {};
    for (const field of FIELDS) {
      const raw = values[field];
      if (typeof raw !== 'string') continue;
      // Vacío = no tocar. Un campo vacío no debe borrar el mensaje en silencio.
      const text = raw.replace(/\r\n/g, '\n').trim();
      if (!text) continue;
      if (text.length > MAX_LEN) {
        return { ok: false, error: `El campo ${field} excede ${MAX_LEN} caracteres.` };
      }
      patch[field] = text;
    }

    if (!Object.keys(patch).length) return { ok: false, error: 'Nada que guardar.' };

    await db
      .update(projects)
      .set({
        tenantRuntimeConfig: sql`jsonb_set(
          coalesce(${projects.tenantRuntimeConfig}, '{}'::jsonb),
          '{messages}',
          coalesce(${projects.tenantRuntimeConfig} -> 'messages', '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb
        )`,
      })
      .where(eq(projects.slug, slug));

    revalidatePath(`/portal/${slug}/messages`);
    return { ok: true };
  } catch (error) {
    console.error('[messages/save]', error instanceof Error ? error.message : error);
    return { ok: false, error: 'No se pudo guardar.' };
  }
}

/** Estado actual + variantes sugeridas, para pintar la pantalla. */
export async function getMessagesForPortal(organizationSlug: string) {
  const slug = normalizeOrgSlug(organizationSlug);
  const current = await resolveTenantMessages(slug);
  return { slug, current };
}
