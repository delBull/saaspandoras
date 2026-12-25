import { cookies, headers } from "next/headers";
import { getNexusAuthContext, OrganizationSDK, validatePortalSession } from "@saasfly/shared";
import {
  collaboratorBelongsToOrganization,
  resolveCollaboratorSessionToken,
} from "@/lib/portal/collaborator-session";
import type { PortalRole } from "@/lib/portal/permissions";

/**
 * ¿Quién está operando el Growth OS y sobre qué tenant?
 *
 * Tres identidades distintas, que no se mezclan:
 *  1. `staff`  — equipo de Pandora's (Nexus). Opera cualquier tenant con permiso.
 *  2. `tenant_user` — persona del tenant, con su propia sesión de portal
 *     (credencial de colaborador). Sólo su organización y según su rol.
 *  3. `tenant_installation` — sesión antigua de instalación (una por producto),
 *     sin identidad personal. Se mantiene por compatibilidad.
 */
export type GrowthActor =
  | { kind: "staff"; orgSlug: string | null; actorId: string; canWrite: boolean }
  | { kind: "tenant_user"; orgSlug: string; actorId: string; role: PortalRole; canWrite: boolean }
  | { kind: "tenant_installation"; orgSlug: string; actorId: string; canWrite: boolean };

const WRITE_ROLES: PortalRole[] = ["owner", "admin", "operator"];

export interface GrowthActorInput {
  /** Headers de la petición (para la sesión de Nexus). */
  requestHeaders: Headers;
  /** Valor de la cookie `pandoras_portal_session`, si existe. */
  portalSessionToken?: string | null;
  /** Slug que se quiere operar (si se conoce). */
  requestedSlug?: string;
}

export async function resolveGrowthActor(input: GrowthActorInput): Promise<GrowthActor | null> {
  // 1. Equipo de Pandora's
  const nexus = await getNexusAuthContext(input.requestHeaders);
  if (nexus.isAuthenticated) {
    const houseRoles = ["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS", "ADMIN_MARKETING", "MARKETING", "OPERATOR"];
    const canWrite = Boolean(
      (nexus.role && houseRoles.includes(nexus.role) && nexus.permissions?.["growth.manage"]) ||
        nexus.role === "SUPER_ADMIN" ||
        nexus.role === "ADMIN",
    );
    return {
      kind: "staff",
      orgSlug: nexus.canonicalOrgId ?? input.requestedSlug ?? null,
      actorId: nexus.email ?? (nexus.collaboratorId ? `collaborator:${nexus.collaboratorId}` : "staff"),
      canWrite,
    };
  }

  const token = String(input.portalSessionToken ?? "").trim();
  if (!token) return null;

  // 2. Persona del tenant con credencial de colaborador (sesión personal)
  const collaboratorSession = await resolveCollaboratorSessionToken(token);
  if (collaboratorSession) {
    if (input.requestedSlug && !(await collaboratorBelongsToOrganization(collaboratorSession, input.requestedSlug))) {
      return null;
    }
    // `canonicalOrgId` es el UUID canónico del proyecto (convención de
    // nexus_collaborators), no el slug; resolverlo evita que los actores
    // `tenant_user` queden fuera de las APIs de Growth que comparan por slug.
    const canonicalOrgId = String(collaboratorSession.canonicalOrgId ?? "").trim();
    if (!canonicalOrgId) return null;
    let orgSlug: string;
    try {
      const org = await OrganizationSDK.resolve(canonicalOrgId.replace(/^org_/, ""));
      orgSlug = org.slug;
    } catch {
      return null;
    }
    if (input.requestedSlug && orgSlug.toLowerCase() !== input.requestedSlug.toLowerCase()) {
      return null;
    }
    return {
      kind: "tenant_user",
      orgSlug,
      actorId: `collaborator:${collaboratorSession.collaboratorId}`,
      role: collaboratorSession.role,
      canWrite: WRITE_ROLES.includes(collaboratorSession.role),
    };
  }

  // 3. Sesión de instalación (compatibilidad)
  const installation = await validatePortalSession(token);
  if (installation) {
    const org = await OrganizationSDK.resolve(installation.projectId, installation.product as any);
    if (!org) return null;
    if (input.requestedSlug && org.slug !== input.requestedSlug) return null;
    return {
      kind: "tenant_installation",
      orgSlug: org.slug,
      actorId: `installation:${installation.installedProductId}`,
      canWrite: true,
    };
  }

  return null;
}

/** Variante para Server Components: lee headers y cookie del request. */
export async function resolveGrowthActorFromRequest(requestedSlug?: string): Promise<GrowthActor | null> {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  return resolveGrowthActor({
    requestHeaders,
    portalSessionToken: cookieStore.get("pandoras_portal_session")?.value ?? null,
    requestedSlug,
  });
}
/** Extrae la cookie del portal de un header `cookie` crudo (para route handlers). */
export function portalSessionFromCookieHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = /(?:^|;\s*)pandoras_portal_session=([^;]+)/.exec(cookieHeader);
  return match ? decodeURIComponent(match[1]!) : null;
}
