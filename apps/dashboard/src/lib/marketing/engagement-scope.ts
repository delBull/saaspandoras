/**
 * 🛡️ Autoridad de la cola de engagement, en un solo lugar.
 *
 * La usan las acciones (`app/admin/engagement/actions.ts`) y la pantalla. Si
 * estuviera duplicada, la pantalla y las escrituras podrían discrepar sobre qué
 * organización es la del actor — y una discrepancia así es cómo un tenant acaba
 * escribiendo en otro.
 *
 * Reglas:
 *  - La sesión se lee con `getNexusAuth` (headers reales de la request).
 *  - El permiso que decide es `marketing.manage`, resuelto con
 *    `resolveEffectivePermissions`; la etiqueta del rol no autoriza por sí sola.
 *  - La organización es `auth.canonicalOrgId`. Una sesión sin organización sólo
 *    puede caer en `pandoras` (HQ) si su rol es de plataforma; el resto se
 *    rechaza en lugar de escribir en el tenant por defecto.
 *  - Ningún valor de la URL ni del cuerpo participa: aquí no hay `searchParams`.
 */

import { resolveEffectivePermissions } from '@saasfly/shared';
import { getNexusAuth } from '@/lib/nexus/server-auth';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

/** Roles de plataforma: pueden operar la organización por defecto (HQ). */
export const ENGAGEMENT_PLATFORM_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'ADMIN_OPERATIONS',
  'ADMIN_MARKETING',
] as const;

export type EngagementScope =
  | { ok: true; orgId: string; actor: string; role: string }
  | { ok: false; reason: string };

export async function resolveEngagementScope(): Promise<EngagementScope> {
  const auth = await getNexusAuth('ADMIN');

  if (!auth.isAuthenticated) {
    return {
      ok: false,
      reason: 'Se requiere una sesión autenticada con marketing.manage para preparar comentarios.',
    };
  }

  const permissions = resolveEffectivePermissions(
    (auth.role ?? 'VIEWER') as never,
    (auth.permissions ?? {}) as unknown as Record<string, boolean>,
    'ADMIN',
  );

  if (permissions['marketing.manage'] !== true) {
    return {
      ok: false,
      reason: `Tu rol '${auth.role}' no tiene marketing.manage: no puedes preparar comentarios.`,
    };
  }

  const sessionOrg = String(auth.canonicalOrgId ?? '').trim();
  const isPlatformRole = (ENGAGEMENT_PLATFORM_ROLES as readonly string[]).includes(
    String(auth.role),
  );

  if (!sessionOrg && !isPlatformRole) {
    return {
      ok: false,
      reason: 'Tu sesión no declara organización: no se puede acotar la cola de engagement.',
    };
  }

  const identity = String(auth.email ?? auth.wallet ?? auth.role ?? 'unknown').toLowerCase();

  return {
    ok: true,
    // `normalizeOrgSlug('')` devuelve `pandoras`: sólo se llega ahí con rol de
    // plataforma, y es la HQ, no un tenant adivinado.
    orgId: normalizeOrgSlug(sessionOrg || 'pandoras'),
    actor: `engagement:${identity}`,
    role: String(auth.role ?? 'UNKNOWN'),
  };
}
