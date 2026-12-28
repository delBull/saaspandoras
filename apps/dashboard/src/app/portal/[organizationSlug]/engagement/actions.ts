'use server';

/**
 * 🗣️ Acciones de la cola de engagement (portal Hermes del tenant).
 *
 * Autoridad (nunca el cuerpo de la petición):
 *   1. La sesión, la pertenencia al tenant y el rol se resuelven con
 *      `requirePortalEngagement` → `resolvePortalContext` sobre los headers y la
 *      cookie reales de la request. El `organizationSlug` que llega del cliente
 *      es sólo contexto de ruteo: se valida contra la sesión.
 *   2. El permiso de lectura es `organization.read`; escribir exige además
 *      `growth.content`, resuelto desde los permisos del rol del portal.
 *   3. La organización sale del contexto del portal resuelto, y **sólo** de ahí.
 *      Nunca hay `'pandoras'` fijo ni `?org=` que cambie de tenant.
 *   4. El id del candidato o del borrador que llega del cliente es una
 *      propuesta: cada `where` filtra además por `canonical_org_id`, así que un
 *      id de otro tenant no actualiza nada.
 *
 * Estas acciones **no publican en ninguna red**: preparan texto y registran
 * dónde quedó. Publicar es un acto humano fuera del sistema.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePortalEngagement } from '@/lib/marketing/engagement-scope';
import {
  createTarget as insertTarget,
  createWatchlistEntry,
  draftComment as buildDraft,
  markPosted as setPosted,
  markWatchlistChecked,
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

type Gate =
  | { ok: true; orgId: string; organizationSlug: string; actor: string }
  | { ok: false; error: string };

/** Puerta de autoridad: una sola implementación, en `engagement-scope.ts`. */
async function requireEngagementActor(organizationSlug: string): Promise<Gate> {
  const scope = await requirePortalEngagement(organizationSlug, { write: true });
  if (!scope.ok) return { ok: false, error: scope.reason };
  return {
    ok: true,
    orgId: scope.orgId,
    organizationSlug: scope.organizationSlug,
    actor: scope.actor,
  };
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

/** Alta de un candidato. La organización y el autor salen de la sesión del portal. */
export async function createTarget(
  organizationSlug: string,
  input: {
    platform: EngagementPlatform;
    url?: string | null;
    author?: string | null;
    topic?: string | null;
    context?: string | null;
  },
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = createTargetSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }

  try {
    const row = await insertTarget(gate.orgId, parsed.data, gate.actor);
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true, targetId: row.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] createTarget', message);
    return { success: false, error: message };
  }
}

/** Propone el comentario con la plantilla del tenant y lo guarda. */
export async function draftComment(
  organizationSlug: string,
  targetId: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(targetId);
  if (!parsed.success) return { success: false, error: 'Identificador de candidato inválido.' };

  try {
    const result = await buildDraft(gate.orgId, parsed.data);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true, draft: { id: result.draftId, text: result.text } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] draftComment', message);
    return { success: false, error: message };
  }
}

/** Guarda el texto editado. Un borrador publicado no se reescribe. */
export async function updateDraft(
  organizationSlug: string,
  draftId: string,
  text: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(draftId);
  if (!parsed.success) return { success: false, error: 'Identificador de borrador inválido.' };
  if (typeof text !== 'string' || !text.trim()) {
    return { success: false, error: 'El borrador no puede quedar vacío.' };
  }

  try {
    const result = await setDraftText(gate.orgId, parsed.data, text);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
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
  organizationSlug: string,
  draftId: string,
  postedUrl: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(draftId);
  if (!parsed.success) return { success: false, error: 'Identificador de borrador inválido.' };

  try {
    const result = await setPosted(gate.orgId, parsed.data, postedUrl);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true, targetId: result.targetId };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] markPosted', message);
    return { success: false, error: message };
  }
}

const watchlistSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    segment: z.string().trim().max(200).optional().nullable(),
    company: z.string().trim().max(200).optional().nullable(),
    role: z.string().trim().max(200).optional().nullable(),
    profileUrl: z.string().trim().max(500).optional().nullable(),
    topics: z.string().trim().max(400).optional().nullable(),
    priority: z.enum(['alta', 'media', 'baja']).optional(),
    notes: z.string().trim().max(1000).optional().nullable(),
  })
  .refine((value) => !value.profileUrl || /^https?:\/\//i.test(value.profileUrl), {
    message: 'La URL del perfil debe empezar por http(s)://',
    path: ['profileUrl'],
  });

/** Alta de una cuenta en la watchlist LinkedIn. Autoridad: sesión del portal. */
export async function createWatchlistAccount(
  organizationSlug: string,
  input: z.infer<typeof watchlistSchema>,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };
  const parsed = watchlistSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }
  try {
    const row = await createWatchlistEntry(
      gate.orgId,
      {
        kind: 'account',
        ...parsed.data,
        searchUrl: parsed.data.profileUrl
          ? null
          : `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(parsed.data.name)}`,
      },
      gate.actor,
    );
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true, targetId: row.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    if (/duplicate key|unique/i.test(message)) {
      return { success: false, error: 'Esa cuenta ya está en la watchlist.' };
    }
    console.error('[engagement] createWatchlistAccount', message);
    return { success: false, error: message };
  }
}

/** Marca una cuenta/búsqueda como revisada hoy (sale del aviso por 7 días). */
export async function markWatchlistCheckedAction(
  organizationSlug: string,
  id: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };
  const parsed = uuid.safeParse(id);
  if (!parsed.success) return { success: false, error: 'Identificador inválido.' };
  try {
    const ok = await markWatchlistChecked(gate.orgId, parsed.data);
    if (!ok) return { success: false, error: 'La entrada no existe en esta organización.' };
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true, targetId: parsed.data };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] markWatchlistChecked', message);
    return { success: false, error: message };
  }
}

/** Cierra un candidato sin comentar, con el motivo escrito. */
export async function skipTarget(
  organizationSlug: string,
  targetId: string,
  motivo: string,
): Promise<EngagementActionResult> {
  const gate = await requireEngagementActor(organizationSlug);
  if (!gate.ok) return { success: false, error: gate.error };

  const parsed = uuid.safeParse(targetId);
  if (!parsed.success) return { success: false, error: 'Identificador de candidato inválido.' };
  if (typeof motivo !== 'string' || !motivo.trim()) {
    return { success: false, error: 'Escribe por qué se salta: sin motivo no se salta.' };
  }

  try {
    const result = await setSkipped(gate.orgId, parsed.data, motivo);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath(`/portal/${gate.organizationSlug}/engagement`);
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[engagement] skipTarget', message);
    return { success: false, error: message };
  }
}
