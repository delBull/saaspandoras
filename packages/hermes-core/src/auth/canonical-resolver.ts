// Dynamic require for next/headers without triggering direct-eval bundler warning
let cookies: any;
let headers: any;
if (typeof process !== "undefined" && typeof window === "undefined") {
    try {
        const req = (globalThis as any)["__non_webpack_require__"] || (typeof require !== "undefined" ? require : null);
        if (req) {
            const mod = req("next/headers");
            cookies = mod.cookies;
            headers = mod.headers;
        }
    } catch (e) {
        // Ignore
    }
}
import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { validatePortalSession } from '@saasfly/shared';
import { OrganizationSDK } from '@saasfly/shared';
import { getAuth, isAdmin } from '@saasfly/auth-sdk';
import { isWalletAuthorizedForTenant } from './wallet-tenant-membership';
import { SessionTokenService } from './session-token.service';

const PORTAL_SESSION_COOKIE = 'pandoras_portal_session';
export type PortalRole = 'owner' | 'admin' | 'operator' | 'viewer';
const PORTAL_ROLE_PERMISSIONS: Record<PortalRole, string[]> = {
  owner: [
    'organization.read', 'organization.update',
    'identity.read', 'identity.write',
    'knowledge.read', 'knowledge.write', 'knowledge.delete',
    'channels.read', 'channels.write', 'channels.connect', 'channels.disconnect',
    'conversations.read', 'activity.read',
    'policies.read', 'policies.write',
    'journeys.read', 'journeys.write',
    'settings.read', 'settings.write',
    'growth.market_attack', 'growth.content', 'growth.analytics', 'growth.strategy',
    'developer.api',
  ],
  admin: [
    'organization.read', 'organization.update',
    'identity.read', 'identity.write',
    'knowledge.read', 'knowledge.write', 'knowledge.delete',
    'channels.read', 'channels.write', 'channels.connect', 'channels.disconnect',
    'conversations.read', 'activity.read',
    'policies.read', 'policies.write',
    'journeys.read', 'journeys.write',
    'settings.read',
    'growth.market_attack', 'growth.content', 'growth.analytics', 'growth.strategy',
    'developer.api',
  ],
  operator: [
    'organization.read', 'identity.read',
    'knowledge.read', 'knowledge.write',
    'channels.read', 'conversations.read', 'activity.read',
    'policies.read', 'journeys.read', 'settings.read',
    'growth.market_attack', 'growth.content', 'growth.analytics', 'growth.strategy',
  ],
  viewer: [
    'organization.read', 'identity.read', 'knowledge.read', 'channels.read',
    'conversations.read', 'activity.read', 'policies.read', 'journeys.read',
    'growth.analytics',
  ],
};

const sessionTokenService = new SessionTokenService();

export interface CanonicalAuthSession {
  actorId: string;
  sessionId: string;
  canonicalOrgId: string;
  projectSlug: string;
  role: 'TENANT_ADMIN' | 'OPERATOR' | 'OWNER' | 'VIEWER';
  isTrial: boolean;
  /** Real EVM wallet of the caller when resolved via the wallet branch (owner gate for secrets). */
  actorWallet?: string | null;
  /** Rol de portal (multiusuario) y permisos derivados del rol, cuando aplica. */
  portalRole?: PortalRole;
  permissions?: string[];
}

function canonicalRoleForPortalRole(portalRole: PortalRole): CanonicalAuthSession['role'] {
  return portalRole === 'owner' ? 'OWNER' :
    portalRole === 'admin' ? 'TENANT_ADMIN' :
    portalRole === 'viewer' ? 'VIEWER' : 'OPERATOR';
}

function portalSessionForRole(portalRole: PortalRole): Pick<CanonicalAuthSession, 'portalRole' | 'permissions'> {
  return {
    portalRole,
    permissions: [...PORTAL_ROLE_PERMISSIONS[portalRole]],
  };
}

function verifyCollaboratorCookieToken(token: string): { collaboratorId: number; canonicalOrgId: string; expiresAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'pcs') return null;
  const [, payloadB64, signatureB64] = parts;
  const secret = process.env.PORTAL_SESSION_SECRET || process.env.PORTAL_JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.trim().length < 32) return null;
  const expected = crypto.createHmac('sha256', secret).update(`pcs|${payloadB64}`).digest();
  let received: Buffer;
  try {
    received = Buffer.from(signatureB64!, 'base64url');
  } catch {
    return null;
  }
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64!, 'base64url').toString('utf8'));
    if (!payload || !Number.isInteger(payload.collaboratorId) || typeof payload.canonicalOrgId !== 'string' || !Number.isInteger(payload.expiresAt)) return null;
    if (payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function mapNexusRoleToPortalRole(role: string | null | undefined): PortalRole | null {
  switch ((role ?? '').trim().toUpperCase()) {
    case 'OWNER': return 'owner';
    case 'ADMIN':
    case 'SUPER_ADMIN':
    case 'TENANT_ADMIN': return 'admin';
    case 'OPERATOR':
    case 'COLLABORATOR': return 'operator';
    case 'VIEWER': return 'viewer';
    default: return null;
  }
}

async function resolveCollaboratorCanonicalSession(token: string, requestedOrganizationSlug?: string): Promise<CanonicalAuthSession | null> {
  const payload = verifyCollaboratorCookieToken(token);
  if (!payload) return null;
  try {
    const { db } = await import('@saasfly/db-core');
    const { nexusCollaborators, projectCollaborators } = await import('@saasfly/db-core/schema');
    const { eq, and } = await import('@saasfly/db-core');
    const [row] = await db
      .select({
        id: nexusCollaborators.id,
        role: nexusCollaborators.role,
        status: nexusCollaborators.status,
        expiresAt: nexusCollaborators.expiresAt,
      })
      .from(nexusCollaborators)
      .where(eq(nexusCollaborators.id, payload.collaboratorId))
      .limit(1);
    if (!row) return null;
    if (String(row.status || '').trim().toUpperCase() !== 'ACTIVE') return null;
    if (!row.expiresAt || new Date(row.expiresAt).getTime() <= Date.now()) return null;

    const portalRole = mapNexusRoleToPortalRole(row.role);
    if (!portalRole) return null;

    const org = await OrganizationSDK.resolve(requestedOrganizationSlug || payload.canonicalOrgId, 'HERMES');
    if (!org) return null;

    const [membership] = await db
      .select({ collaboratorId: projectCollaborators.collaboratorId })
      .from(projectCollaborators)
      .where(and(
        eq(projectCollaborators.projectId, org.slug),
        eq(projectCollaborators.collaboratorId, row.id),
      ))
      .limit(1);
    if (!membership) return null;

    return {
      actorId: `collaborator:${row.id}`,
      sessionId: token,
      canonicalOrgId: org.organizationId,
      projectSlug: org.slug,
      isTrial: org.tenantType === 'TRIAL',
      role: canonicalRoleForPortalRole(portalRole),
      ...portalSessionForRole(portalRole),
    };
  } catch (err) {
    console.warn('[resolveCanonicalAuthSession] Collaborator session check failed:', err);
    return null;
  }
}

/**
 * Core canonical resolver for establishing a secure authenticated session.
 * Supports:
 * 1. Portal Session (JWT Cookie)
 * 2. Web3 Wallet (Thirdweb/x-wallet-address headers)
 * 3. Bearer Token (TMA/API)
 */
export async function resolveCanonicalAuthSession(
  req?: NextRequest,
  requestedOrganizationSlug?: string
): Promise<CanonicalAuthSession | null> {
  // El cliente/rutas internas pueden mandar `org_<slug>`; para resolver la
  // autoridad se normaliza el prefijo de ruta (nunca se usa como autoridad).
  const requestedSlug = requestedOrganizationSlug
    ? requestedOrganizationSlug.trim().replace(/^org_/i, '')
    : undefined;
  // Try retrieving headers and cookies (from NextRequest or Next.js app router context)
  const reqHeaders = req ? req.headers : await headers();
  const cookieStore = req ? { get: (name: string) => req.cookies.get(name) } : await cookies();

  let sessionToken = cookieStore.get(PORTAL_SESSION_COOKIE)?.value;
  let tenantIdentifier: string | null = null;
  let actorId = 'anonymous_actor';
  let sessionId = '';
  let role: CanonicalAuthSession['role'] = 'OPERATOR';
  let isTrial = false;

  // 1. Fallback: Web3 Wallet / Admin Dashboard Session (Highest precedence if requested)
  // Only attempt if we know what organization is requested
  if (!sessionToken && requestedSlug) {
    try {
      const auth = await getAuth(reqHeaders);
      const callerWallet = auth.session?.address?.toLowerCase() ||
        (auth.isVerified ? (reqHeaders.get('x-wallet-address')?.toLowerCase() || reqHeaders.get('x-thirdweb-address')?.toLowerCase()) : null);

      if (callerWallet) {
        const isUserAdmin = await isAdmin(callerWallet);
        const isTenantAuthorized = await isWalletAuthorizedForTenant(callerWallet, requestedSlug);

        if (isUserAdmin || isTenantAuthorized) {
          const organization = await OrganizationSDK.resolve(requestedSlug, 'HERMES');
          
          return {
            actorId: `wallet_${callerWallet.slice(0, 10)}`,
            sessionId: `wallet_session_${callerWallet}`,
            canonicalOrgId: organization.organizationId,
            projectSlug: organization.slug,
            role: 'OWNER',
            isTrial: organization.tenantType === 'TRIAL',
            actorWallet: callerWallet,
            ...portalSessionForRole('owner'),
          };
        }
      }
    } catch (e) {
      console.warn('[resolveCanonicalAuthSession] Wallet fallback probe:', e);
    }
  }

  // 2. Validate Portal Session (colaborador firmado pcs.* o instalación ps_*)
  if (sessionToken) {
    if (sessionToken.startsWith('pcs.')) {
      const collaboratorSession = await resolveCollaboratorCanonicalSession(sessionToken, requestedSlug);
      if (collaboratorSession) return collaboratorSession;
    }
    const session = await validatePortalSession(sessionToken);
    if (session) {
      const org = await OrganizationSDK.resolve(session.projectId, session.product as any);
      if (org) {
        tenantIdentifier = org.slug || org.organizationId;
        actorId = `session_${session.installedProductId}`;
        sessionId = sessionToken;
        role = 'TENANT_ADMIN';
        isTrial = session.isTrial || session.plan === 'trial' || org.tenantType === 'TRIAL';
      }
    }
  }

  // 3. Check Bearer token if no cookie (for TMA or API integrations)
  if (!tenantIdentifier) {
    const authHeader = reqHeaders.get('authorization') || '';
    const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (bearerToken) {
      try {
        const payload = sessionTokenService.verifyToken(bearerToken);
        tenantIdentifier = payload.organizationId;
        actorId = (payload as any).actorId || (payload as any).sub || 'tma_actor';
        sessionId = bearerToken;
        role = 'OPERATOR';
      } catch {
        // invalid token
      }
    }
  }

  if (!tenantIdentifier) {
    return null;
  }

  // Double check matching if requestedSlug is provided (normalizado sin org_)
  if (requestedSlug) {
    const isAuthorized =
      tenantIdentifier === requestedSlug ||
      tenantIdentifier.toLowerCase().replace(/^org_/, '') === requestedSlug.toLowerCase();
    if (!isAuthorized) {
       // Could be that tenantIdentifier is the UUID and requested is slug, we resolve it safely
       const org = await OrganizationSDK.resolve(tenantIdentifier, 'HERMES');
       if (!org || (org.slug.toLowerCase() !== requestedSlug.toLowerCase() && org.organizationId !== requestedSlug)) {
          return null; // Cross-tenant spoofing rejected
       }
       tenantIdentifier = String(org.organizationId);
       const projectSlug = org.slug;
       
       return {
         actorId,
         sessionId,
         canonicalOrgId: tenantIdentifier,
         projectSlug,
         role,
         isTrial,
         ...((role as string) === 'TENANT_ADMIN' || (role as string) === 'OWNER' ? portalSessionForRole('owner') : portalSessionForRole('operator')),
       };
    }
  }
  
  // Resolve completely
  const org = await OrganizationSDK.resolve(tenantIdentifier, 'HERMES');
  if (!org) return null;
  const portalRole: PortalRole = (role as string) === 'OWNER' || (role as string) === 'TENANT_ADMIN' ? 'owner' : 'operator';
  return {
    actorId,
    sessionId,
    canonicalOrgId: org.organizationId,
    projectSlug: org.slug,
    role,
    isTrial: isTrial || org.tenantType === 'TRIAL',
    ...portalSessionForRole(portalRole),
  };
}
