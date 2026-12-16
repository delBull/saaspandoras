/**
 * 🛡️ Autoridad de la cola de engagement, en un solo lugar.
 *
 * La usan las acciones (`app/portal/[organizationSlug]/engagement/actions.ts`)
 * y la pantalla. Si estuviera duplicada, la pantalla y las escrituras podrían
 * discrepar sobre qué organización es la del actor — y una discrepancia así es
 * cómo un tenant acaba escribiendo en otro.
 *
 * Reglas:
 *  - La sesión, la pertenencia al tenant y el rol los resuelve
 *    `resolvePortalContext` (la frontera de autoridad del portal). El slug de
 *    la URL es sólo contexto de ruteo: el resolver verifica que la sesión
 *    alcance esa organización.
 *  - El permiso que decide es `organization.read` (el mismo que declara el
 *    sidebar del portal); para escribir se exige además `growth.content`.
 *    La etiqueta del rol no autoriza por sí sola.
 *  - La organización canónica sale del contexto resuelto
 *    (`portalCtx.organization.slug`), nunca de un valor fijo ni del query.
 *  - Un fallo de autorización del portal se devuelve como error explícito; un
 *    fallo inesperado se propaga, no se convierte en «ok» ni en lista vacía.
 */

import type { PortalPermission, PortalRole } from '@/lib/portal/permissions';
import { PortalAuthorizationError, type PortalContext } from '@/lib/portal/portal-types';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';

/** Permiso de lectura del módulo (coincide con `PortalSidebar`). */
export const PORTAL_ENGAGEMENT_READ_PERMISSION: PortalPermission = 'organization.read';

/** Permiso adicional para proponer/editar/registrar comentarios. */
export const PORTAL_ENGAGEMENT_WRITE_PERMISSION: PortalPermission = 'growth.content';

export type PortalEngagementScope =
  | {
      ok: true;
      /** `canonical_org_id` normalizado del tenant resuelto por la sesión. */
      orgId: string;
      organizationSlug: string;
      organizationName: string;
      actor: string;
      role: PortalRole;
      canWrite: boolean;
    }
  | {
      ok: false;
      code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'INVALID_CONTEXT';
      reason: string;
    };

/**
 * Puerta única de autoridad para la cola de engagement del portal Hermes.
 *
 * @param organizationSlug slug de la ruta (sólo contexto: se verifica contra la sesión)
 * @param options.write exige además el permiso de escritura (`growth.content`)
 */
export async function requirePortalEngagement(
  organizationSlug: string,
  options: { write?: boolean } = {},
): Promise<PortalEngagementScope> {
  const requested = String(organizationSlug ?? '').trim();
  if (!requested) {
    return {
      ok: false,
      code: 'INVALID_CONTEXT',
      reason: 'Falta la organización en la ruta: no se puede acotar la cola de engagement.',
    };
  }

  let ctx: PortalContext;
  try {
    ctx = await resolvePortalContext(requested);
  } catch (error) {
    if (error instanceof PortalAuthorizationError) {
      return {
        ok: false,
        code: 'UNAUTHORIZED',
        reason: `Acceso denegado al portal: ${error.message}`,
      };
    }
    // Un fallo inesperado no es «sin permiso»: se propaga con su causa.
    throw error;
  }

  const permissions = ctx.tenant.permissions ?? [];

  if (!permissions.includes(PORTAL_ENGAGEMENT_READ_PERMISSION)) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      reason: `Tu rol '${ctx.tenant.role}' no tiene ${PORTAL_ENGAGEMENT_READ_PERMISSION}: no puedes ver la cola de engagement.`,
    };
  }

  const canWrite = permissions.includes(PORTAL_ENGAGEMENT_WRITE_PERMISSION);
  if (options.write && !canWrite) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      reason: `Tu rol '${ctx.tenant.role}' no tiene ${PORTAL_ENGAGEMENT_WRITE_PERMISSION}: no puedes preparar ni registrar comentarios.`,
    };
  }

  // El id canónico sale del contexto resuelto por la sesión, nunca del query.
  const rawOrg = String(ctx.organization.slug || ctx.tenant.organizationSlug || '').trim();
  if (!rawOrg) {
    return {
      ok: false,
      code: 'INVALID_CONTEXT',
      reason:
        'El contexto del portal no declara organización canónica: no se puede acotar la cola de engagement.',
    };
  }

  return {
    ok: true,
    orgId: normalizeOrgSlug(rawOrg),
    organizationSlug: ctx.organization.slug || rawOrg,
    organizationName: ctx.organization.name,
    actor: `engagement:${ctx.tenant.actorId}`,
    role: ctx.tenant.role,
    canWrite,
  };
}
