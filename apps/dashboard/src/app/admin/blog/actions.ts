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
  setPostStatus,
  updatePost,
  type BlogPostStatus,
} from '@/lib/blog/posts';

export type BlogActionResult = {
  success: boolean;
  error?: string;
  postId?: string;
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
});

export type BlogPostFormInput = {
  title: string;
  slug: string;
  summary?: string | null;
  body_md: string;
  author: string;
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
