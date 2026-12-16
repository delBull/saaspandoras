'use server';

/**
 * 🗣️ Acciones de la cola de engagement.
 *
 * Autoridad (nunca el cuerpo de la petición):
 *   1. La sesión se resuelve con los headers reales de la request
 *      (`lib/nexus/server-auth`), no con la llamada sin argumentos, que en el
 *      bundle de servidor de webpack queda vacía.
 *   2. El permiso que decide es `marketing.manage`, resuelto con
 *      `resolveEffectivePermissions` — no la etiqueta del rol.
 *   3. La organización sale de `auth.canonicalOrgId` y **sólo** de ahí. Una
 *      sesión sin organización escribe como `pandoras` únicamente si su rol es
 *      de plataforma; cualquier otra se rechaza (fail-closed) en lugar de
 *      escribir en el tenant equivocado.
 *   4. El id del candidato o del borrador que llega del cliente es una
 *      propuesta: cada `where` filtra además por `canonical_org_id`, así que un
 *      id de otro tenant no actualiza nada.
 *
 * Estas acciones **no publican en ninguna red**: preparan texto y registran
 * dónde quedó. Publicar es un acto humano fuera del sistema.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { resolveEngagementScope } from '@/lib/marketing/engagement-scope';
import {
  createTarget as insertTarget,
  draftComment as buildDraft,
  markPosted as setPosted,
  skipTarget as setSkipped,
  updateDraft as setDraftText,
  type EngagementPlatform,
} from '@/lib/marketing/engagement';

export type EngagementActionResult = {
  success: boolean;
  error?: string;
  /** Borrador devuelto por `draftComment`. */
  draft?: { id: string; text: string };
  targetId?: string;
};

type Gate = { ok: true; orgId: string; actor: string } | { ok: false; error: string };

/** Puerta de autoridad: una sola implementación, en `engagement-scope.ts`. */
async function requireEngagementActor(): Promise<Gate> {
  const scope = await resolveEngagementScope();
  if (!scope.ok) return { ok: false, error: scope.reason };
  return { ok: true, orgId: scope.orgId, actor: scope.actor };
}

const uuid = z.string().uuid('Identificador inválido.');

const createTargetSchema = z
  .object({
    platform: z.enum(['linkedin', 'hn', 'x']),
    url: z.string().trim().max(2000).optional().nullable(),
    author: z.string().trim().max(200).optional().nullable(),
    topic: z.string().trim().max(300).optional().nullable(),
    context: z.string().trim().max(4000).optional().nullable(),
  })
  .refine((value) => Boolean(value.context) || Boolean(value.url), {
    message: 'Pega la URL o el texto del post: sin materia prima no hay comentario.',
    path: ['context'],
  })
  .refine((value) => !value.url || /^https?:\/\//i.test(value.url), {
    message: 'La URL debe empezar por http(s)://',
    path: ['url'],
  });

/** Alta de un candidato. La organización y el autor salen de la sesión. */
export async function createTarget(input: {
  platform: EngagementPlatform;
  url?: string | null;
  author?: string | null;
  topic?: string | null;
  context?: string | null;
}): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = createTargetSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  try {
    const row = await insertTarget(gate.orgId, parsed.data, gate.actor);
    revalidatePath('/admin/engagement');
    return { success: true, targetId: row.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] createTarget', message);
    return { success: false, error: message };
  }
}

/** Propone el comentario con la plantilla del tenant y lo guarda. */
export async function draftComment(targetId: string): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(targetId);
  if (!parsed.success) return { success: false, error: 'Identificador de candidato inválido.' };

  try {
    const result = await buildDraft(gate.orgId, parsed.data);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/engagement');
    return { success: true, draft: { id: result.draftId, text: result.text } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] draftComment', message);
    return { success: false, error: message };
  }
}

/** Guarda el texto editado. Un borrador publicado no se reescribe. */
export async function updateDraft(draftId: string, text: string): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(draftId);
  if (!parsed.success) return { success: false, error: 'Identificador de borrador inválido.' };
  if (typeof text !== 'string' || !text.trim()) {
    return { success: false, error: 'El borrador no puede quedar vacío.' };
  }

  try {
    const result = await setDraftText(gate.orgId, parsed.data, text);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/engagement');
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] updateDraft', message);
    return { success: false, error: message };
  }
}

/**
 * Marca el comentario como publicado en la URL que devuelve la persona. Es la
 * única vía por la que un candidato pasa a `posted`.
 */
export async function markPosted(
  draftId: string,
  postedUrl: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(draftId);
  if (!parsed.success) return { success: false, error: 'Identificador de borrador inválido.' };

  try {
    const result = await setPosted(gate.orgId, parsed.data, postedUrl);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/engagement');
    return { success: true, targetId: result.targetId };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] markPosted', message);
    return { success: false, error: message };
  }
}

/** Cierra un candidato sin comentar, con el motivo escrito. */
export async function skipTarget(
  targetId: string,
  motivo: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(targetId);
  if (!parsed.success) return { success: false, error: 'Identificador de candidato inválido.' };
  if (typeof motivo !== 'string' || !motivo.trim()) {
    return { success: false, error: 'Escribe por qué se salta: sin motivo no se salta.' };
  }

  try {
    const result = await setSkipped(gate.orgId, parsed.data, motivo);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/engagement');
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] skipTarget', message);
    return { success: false, error: message };
  }
}
