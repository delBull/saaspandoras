/**
 * 🛡️ Autoridad del blog de Pandora's, en un solo lugar.
 *
 * El blog es de Pandora's general, no de un tenant: la organización es siempre
 * `pandoras` y no sale de la URL ni del cuerpo. Lo único que se resuelve de la
 * sesión es si el actor es administrador de plataforma.
 *
 * La usan la pantalla (`app/admin/blog/page.tsx`) y las server actions
 * (`app/admin/blog/actions.ts`). Si estuviera duplicada, la pantalla y las
 * escrituras podrían discrepar sobre quién puede escribir.
 */

import { getNexusAuth } from '@/lib/nexus/server-auth';

export const BLOG_ORG_ID = 'pandoras' as const;

/** Roles de administración de plataforma que pueden gestionar el blog. */
export const BLOG_ADMIN_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'ADMIN_OPERATIONS',
  'ADMIN_MARKETING',
] as const;

export type BlogScope =
  | { ok: true; orgId: typeof BLOG_ORG_ID; actor: string; role: string }
  | { ok: false; reason: string };

export async function resolveBlogScope(): Promise<BlogScope> {
  // `getNexusAuth` lee los headers reales de la request (ver lib/nexus/server-auth).
  const auth = await getNexusAuth('ADMIN');

  if (!auth.isAuthenticated) {
    return {
      ok: false,
      reason: 'Se requiere una sesión autenticada de administrador para gestionar el blog.',
    };
  }

  const role = String(auth.role ?? '');
  if (!(BLOG_ADMIN_ROLES as readonly string[]).includes(role)) {
    return {
      ok: false,
      reason: `Tu rol '${role || 'sin rol'}' no puede gestionar el blog.`,
    };
  }

  const identity = String(auth.email ?? auth.wallet ?? auth.role ?? 'unknown').toLowerCase();

  return {
    ok: true,
    orgId: BLOG_ORG_ID,
    actor: `blog:${identity}`,
    role,
  };
}
