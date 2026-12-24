import type { NextRequest } from 'next/server';
import {
  resolveCanonicalAuthSession,
  TenantAuthorityService,
  type CanonicalTenantIdentity,
} from '@saasfly/hermes-core';

export interface HermesApiSession {
  canonicalTenant: CanonicalTenantIdentity;
  actorId: string;
  sessionId: string;
  role: 'owner' | 'operator';
  portalRole?: 'owner' | 'admin' | 'operator' | 'viewer';
  permissions: string[];
}

/**
 * Resolver único para las APIs de Hermes/Growth del portal.
 * Acepta sesión de instalación (ps_*), colaborador firmado (pcs_*), wallet JWT
 * verificado y Bearer TMA; el tenant y los permisos salen del servidor.
 */
export async function resolveHermesApiSession(
  req: NextRequest,
  requestedSlug?: string | null,
): Promise<HermesApiSession | null> {
  const session = await resolveCanonicalAuthSession(req, requestedSlug ?? undefined);
  if (!session) return null;

  const canonicalTenant = await TenantAuthorityService.resolveCanonicalTenant(session.canonicalOrgId);
  if (!canonicalTenant) return null;

  return {
    canonicalTenant,
    actorId: session.actorId,
    sessionId: session.sessionId,
    role: session.role === 'OWNER' || session.role === 'TENANT_ADMIN' ? 'owner' : 'operator',
    portalRole: session.portalRole,
    permissions: session.permissions ?? [],
  };
}

export function canManagePortalContent(auth: Pick<HermesApiSession, 'portalRole' | 'permissions'>): boolean {
  if (auth.portalRole === 'owner' || auth.portalRole === 'admin') return true;
  return auth.permissions.includes('settings.write');
}

export function isPortalWriter(auth: Pick<HermesApiSession, 'portalRole'>): boolean {
  return auth.portalRole !== 'viewer';
}
