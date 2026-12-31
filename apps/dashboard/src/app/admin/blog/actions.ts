'use server';

/**
 * 📝 Acciones del admin del blog.
 *
 * Autoridad (nunca el cuerpo de la petición):
 *   1. La sesión se resuelve con `resolveBlogScope()` (headers reales).
 *   2. Sólo roles de administración de plataforma pueden leer o escribir.
 *   3. La organización es siempre `pandoras`: el blog es de Pandora's general,
 *      no de un tenant. No hay `?org=` ni `orgId` en el cuerpo.
 *   4. El id que llega del cliente es una propuesta: cada `where` del servidor
 *      filtra además por `canonical_org_id`.
 *   5. Todo error de escritura se devuelve explícito; nunca se oculta.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { resolveBlogScope } from '@/lib/blog/scope';
import {
  createPost,
  deletePost,
  findTranslationPost,
  getAdminPost,
  saveTranslationPost,
  setPostStatus,
  skipPost,
  updatePost,
  type BlogPostLang,
  type BlogPostStatus,
} from '@/lib/blog/posts';
import { BlogTranslationError, translateBlogPost } from '@/lib/blog/translate';
import { sendBlogPostAsNewsletter } from '@/lib/newsletter/blog-bridge';
import { recordActionEvent } from '@/lib/governance/action-ledger';

export type BlogActionResult = {
  success: boolean;
  error?: string;
  message?: string;
  postId?: string;
};

export type BlogTranslateResult = BlogActionResult & {
  code?: string;
  lang?: BlogPostLang;
  needsConfirmation?: boolean;
  existingId?: string;
  existingStatus?: BlogPostStatus;
};

type Gate = { ok: true; orgId: string; actor: string } | { ok: false; error: string };

async function requireBlogActor(): Promise<Gate> {
  const scope = await resolveBlogScope();
  if (!scope.ok) return { ok: false, error: scope.reason };
  return { ok: true, orgId: scope.orgId, actor: scope.actor };
}

const uuid = z.string().uuid('Identificador de post inválido.');

const postSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio.').max(240, 'El título es demasiado largo.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'El slug es obligatorio.')
    .max(120, 'El slug es demasiado largo.')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'El slug sólo puede tener minúsculas, números y guiones (sin espacios).',
    ),
  summary: z
    .string()
    .trim()
    .max(2000, 'El resumen es demasiado largo.')
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
  body_md: z
    .string()
    .min(1, 'El cuerpo no puede estar vacío.')
    .max(300000, 'El cuerpo es demasiado largo.')
    .refine((value) => value.trim().length > 0, 'El cuerpo no puede estar vacío.'),
  author: z
    .string()
    .trim()
    .min(1, 'El autor es obligatorio.')
    .max(120, 'El autor es demasiado largo.'),
  lang: z.enum(['en', 'es']).default('en'),
  scheduled_for: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => (value ? value : null))
    .refine(
      (value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value),
      'La fecha programada debe tener formato YYYY-MM-DD.',
    ),
});

export type BlogPostFormInput = {
  title: string;
  slug: string;
  summary?: string | null;
  body_md: string;
  author: string;
  lang?: BlogPostLang;
  scheduled_for?: string | null;
};

function parsePostInput(input: BlogPostFormInput) {
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' };
  }
  return { ok: true as const, data: parsed.data };
}

/** Alta. `status` decide si nace borrador o publicado. */
export async function createPostAction(
  input: BlogPostFormInput,
  status: BlogPostStatus = 'draft',
): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  if (status !== 'draft' && status !== 'published') {
    return { success: false, error: 'Estado inválido.' };
  }

  const parsed = parsePostInput(input);
  if (!parsed.ok) return { success: false, error: parsed.error };

  try {
    const result = await createPost(gate.orgId, { ...parsed.data, status }, gate.actor);
    if (!result.ok) return { success: false, error: result.error };
    if (parsed.data.scheduled_for) {
      await recordActionEvent({
        orgId: gate.orgId,
        actionType: 'messaging.newsletter.send',
        status: 'APPROVED',
        resourceScope: `blog:${result.id}`,
        proposedBy: gate.actor,
        approvedBy: gate.actor,
        proposal: { postId: result.id, scheduledFor: parsed.data.scheduled_for },
      });
    }
    revalidatePath('/admin/blog');
    return { success: true, postId: result.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] createPost', message);
    return { success: false, error: message };
  }
}

/** Edición de contenido. El estado se cambia con `setPostStatusAction`. */
export async function updatePostAction(
  id: string,
  input: BlogPostFormInput,
): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const idParsed = uuid.safeParse(id);
  if (!idParsed.success) return { success: false, error: 'Identificador de post inválido.' };

  const parsed = parsePostInput(input);
  if (!parsed.ok) return { success: false, error: parsed.error };

  try {
    const result = await updatePost(gate.orgId, idParsed.data, parsed.data);
    if (!result.ok) return { success: false, error: result.error };
    if (parsed.data.scheduled_for) {
      await recordActionEvent({
        orgId: gate.orgId,
        actionType: 'messaging.newsletter.send',
        status: 'APPROVED',
        resourceScope: `blog:${result.id}`,
        proposedBy: gate.actor,
        approvedBy: gate.actor,
        proposal: { postId: result.id, scheduledFor: parsed.data.scheduled_for },
      });
    }
    revalidatePath('/admin/blog');
    return { success: true, postId: result.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] updatePost', message);
    return { success: false, error: message };
  }
}

/** Publicar o despublicar. */
export async function setPostStatusAction(
  id: string,
  status: BlogPostStatus,
): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const idParsed = uuid.safeParse(id);
  if (!idParsed.success) return { success: false, error: 'Identificador de post inválido.' };
  if (status !== 'draft' && status !== 'published') {
    return { success: false, error: 'Estado inválido.' };
  }

  try {
    const result = await setPostStatus(gate.orgId, idParsed.data, status);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/blog');
    return { success: true, postId: result.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] setPostStatus', message);
    return { success: false, error: message };
  }
}

/**
 * Traduce el post al otro idioma con Gemini y lo guarda como BORRADOR en el
 * mismo `group_id` (mismo slug), con `translated_auto=true` y
 * `translation_of=<id original>`. Nunca publica solo.
 *
 * Si ya existe una traducción en ese idioma no se sobrescribe sin confirmación:
 * sin `overwrite` devuelve `needsConfirmation: true` y el admin decide.
 */
export async function translatePostAction(
  id: string,
  options?: { overwrite?: boolean },
): Promise<BlogTranslateResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const idParsed = uuid.safeParse(id);
  if (!idParsed.success) return { success: false, error: 'Identificador de post inválido.' };

  try {
    const source = await getAdminPost(gate.orgId, idParsed.data);
    if (!source) return { success: false, error: 'El post no existe en esta organización.' };
    if (source.translated_auto) {
      return {
        success: false,
        error: 'Este post es una traducción automática. Edita el original o traduce desde él.',
      };
    }

    const targetLang: BlogPostLang = source.lang === 'en' ? 'es' : 'en';
    const existing = await findTranslationPost(gate.orgId, source.group_id, targetLang);

    if (existing && options?.overwrite !== true) {
      return {
        success: false,
        lang: targetLang,
        needsConfirmation: true,
        existingId: existing.id,
        existingStatus: existing.status,
        error: `Ya existe una traducción en ${targetLang.toUpperCase()} ("${existing.title}"). Confirma para sobrescribirla.`,
      };
    }

    const translated = await translateBlogPost(
      { title: source.title, summary: source.summary, body_md: source.body_md },
      { sourceLang: source.lang, targetLang },
    );

    const saved = await saveTranslationPost(gate.orgId, {
      groupId: source.group_id,
      slug: source.slug,
      lang: targetLang,
      title: translated.title,
      summary: translated.summary,
      body_md: translated.body_md,
      author: source.author,
      translationOf: source.id,
      overwriteId: existing?.id,
      createdBy: gate.actor,
    });
    if (!saved.ok) return { success: false, error: saved.error };

    revalidatePath('/admin/blog');
    return { success: true, postId: saved.id, lang: targetLang };
  } catch (error) {
    if (error instanceof BlogTranslationError) {
      console.error('[admin/blog] translatePost', error.code, error.message);
      return { success: false, error: error.message, code: error.code };
    }
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] translatePost', message);
    return { success: false, error: message };
  }
}

/**
 * Envía un post publicado como newsletter a los suscriptores con
 * consentimiento activo, usando el canal Newsletter del tenant (Resend/SMTP).
 * La acción no confía en el body para la org: siempre `pandoras` vía scope.
 */
export async function sendPostNewsletterAction(postId: string): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };
  const parsedId = uuid.safeParse(postId);
  if (!parsedId.success) return { success: false, error: 'Identificador de post inválido.' };

  try {
    const result = await sendBlogPostAsNewsletter({
      orgSlug: gate.orgId,
      postId: parsedId.data,
      actor: gate.actor,
      humanApproved: true,
    });
    if (!result.success) {
      return { success: false, error: result.error ?? 'No se pudo enviar la newsletter.' };
    }
    revalidatePath('/admin/blog');
    return { success: true, message: result.message, postId: parsedId.data };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] sendPostNewsletter', message);
    return { success: false, error: message };
  }
}

/** Marca/desmarca un borrador como skipped (no se borra; sale de la cola). */
export async function skipPostAction(id: string, skipped: boolean): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const idParsed = uuid.safeParse(id);
  if (!idParsed.success) return { success: false, error: 'Identificador de post inválido.' };

  try {
    const result = await skipPost(gate.orgId, idParsed.data, skipped);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/blog');
    return {
      success: true,
      postId: result.id,
      message: skipped ? 'Borrador marcado como skipped.' : 'Borrador reactivado.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] skipPost', message);
    return { success: false, error: message };
  }
}

/** Borrar. Lo saca del blog (la API sólo lee filas existentes). */
export async function deletePostAction(id: string): Promise<BlogActionResult> {
  const gate = await requireBlogActor();
  if (!gate.ok) return { success: false, error: gate.error };

  const idParsed = uuid.safeParse(id);
  if (!idParsed.success) return { success: false, error: 'Identificador de post inválido.' };

  try {
    const result = await deletePost(gate.orgId, idParsed.data);
    if (!result.ok) return { success: false, error: result.error };
    revalidatePath('/admin/blog');
    return { success: true, postId: result.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[admin/blog] deletePost', message);
    return { success: false, error: message };
  }
}
