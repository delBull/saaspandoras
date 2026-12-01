/**
 * 🛡️ Nexus Sovereign RBAC & Capability Enforcement Engine
 * apps/dashboard/src/lib/nexus/nexus-rbac.ts
 *
 * Centralizes authentication and role-based capability resolution across
 * the Pandora's Nexus command plane and internal sub-applications.
 */

import { db } from '@saasfly/db-core';
import { users, nexusCollaborators, projectCollaborators, projects, type NexusPermissionsOverride, type NexusProvisionStatus } from '@saasfly/db-core/schema';
import { eq, and, gt, asc, sql } from "@saasfly/db-core";
import { getAuth, isSuperAdmin } from '@saasfly/auth-sdk';
import crypto from 'crypto';

type HeadersFn = () => Promise<Headers>;
type CookiesFn = () => Promise<{ get: (name: string) => { value: string } | undefined }>;

let nextHeaders: HeadersFn | undefined;
let nextCookies: CookiesFn | undefined;

/**
 * `next/headers` dentro de una librería compartida.
 *
 * ⚠️ Este módulo también entra en bundles de CLIENTE (barrel de `@saasfly/shared`),
 * así que aquí NO se puede importar `next/headers` ni estática ni dinámicamente:
 * Next lo rechaza en el build. Se resuelve por `require` en runtime, que el
 * bundler no analiza.
 *
 * En el bundle de servidor de webpack ese `require` **no** resuelve el módulo
 * (es un alias de webpack, no un path real): `headers()`/`cookies()` quedan
 * vacíos y todo llamador que no pase los headers explícitamente se resuelve como
 * NO autenticado, sólo en producción. Por eso:
 *   1. cada página/ruta del dashboard pasa `await headers()` explícitamente, y
 *   2. aquí se avisa fuerte si falta, en lugar de fallar en silencio.
 */
function probeNextHeadersModule(): void {
    if (typeof window !== "undefined") return;
    if (nextHeaders && nextCookies) return;
    try {
        const globalScope = globalThis as unknown as { __non_webpack_require__?: (id: string) => unknown };
        const req = globalScope.__non_webpack_require__ ?? (typeof require !== "undefined" ? require : null);
        if (req) {
            const mod = req("next/headers") as { headers?: HeadersFn; cookies?: CookiesFn };
            if (typeof mod?.headers === "function") nextHeaders = mod.headers;
            if (typeof mod?.cookies === "function") nextCookies = mod.cookies;
        }
    } catch {
        // Ignore
    }
}

probeNextHeadersModule();

export type NexusRole = 
  | 'SUPER_ADMIN' 
  | 'ADMIN' 
  | 'ADMIN_OPERATIONS' 
  | 'ADMIN_MARKETING' 
  | 'ADMIN_COMPLIANCE' 
  | 'TENANT_ADMIN' 
  | 'COMMUNITY_MANAGER'
  | 'OPERATOR' 
  | 'MARKETING' 
  | 'VIEWER';

export type NexusSurface = 'ADMIN' | 'NEXUS' | 'ACADEMY' | 'TMA' | 'UNKNOWN';

export interface NexusPermissions {
  'users.manage': boolean;
  'tenants.manage': boolean;
  'finance.manage': boolean;
  'growth.manage': boolean;
  'marketing.manage': boolean;
  'nexus.manage': boolean;
  'compliance.manage'?: boolean;
  'calendar.manage'?: boolean;
  ecosystem: boolean;
  institutionalBooks: boolean;
  academyAdmin?: boolean;
  dealRoom?: boolean;
  settings?: boolean;
  hermesQa?: boolean;
  /** Acceso al Developer Hub (se otorga desde la bandeja de aprobaciones). */
  developer?: boolean;
}

// Re-export moved to shared/src/index.ts for client compatibility

export interface NexusAuthContext {
  isAuthenticated: boolean;
  role: NexusRole | null;
  wallet?: string | null;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  collaboratorId?: number | null;
  canonicalOrgId?: string | null;
  whatsappPhone?: string | null;
  provisionStatus?: NexusProvisionStatus | null;
  surface: NexusSurface;
  permissions: NexusPermissions;
}

const DEFAULT_EMPTY_PERMISSIONS: NexusPermissions = {
  'users.manage': false,
  'tenants.manage': false,
  'finance.manage': false,
  'growth.manage': false,
  'marketing.manage': false,
  'nexus.manage': false,
  'compliance.manage': false,
  'calendar.manage': false,
  ecosystem: false,
  institutionalBooks: false,
};

/**
 * 🔒 Pure permission resolver with deterministic role defaults and fail-closed security.
 * Note: Institutional books is strictly restricted to SUPER_ADMIN regardless of manual overrides.
 */
export function resolveEffectivePermissions(
  role: NexusRole,
  overrides?: Partial<Record<string, boolean>> | null,
  surface: NexusSurface = 'UNKNOWN'
): NexusPermissions {
  const defaultsByRole: Record<NexusRole, NexusPermissions> = {
    SUPER_ADMIN: {
      'users.manage': true,
      'tenants.manage': true,
      'finance.manage': true,
      'growth.manage': true,
      'marketing.manage': true,
      'nexus.manage': true,
      'compliance.manage': true,
      'calendar.manage': true,
      ecosystem: true,
      institutionalBooks: true,
    },
    ADMIN: {
      'users.manage': true,
      'tenants.manage': true,
      'finance.manage': true,
      'growth.manage': true,
      'marketing.manage': true,
      'nexus.manage': true,
      'compliance.manage': true,
      'calendar.manage': true,
      ecosystem: true,
      institutionalBooks: false, // Strict double-layer Discord required for books
    },
    ADMIN_OPERATIONS: {
      'users.manage': true,
      'tenants.manage': true,
      'finance.manage': false,
      'growth.manage': true,
      'marketing.manage': false,
      'nexus.manage': true,
      'compliance.manage': false,
      'calendar.manage': true,
      ecosystem: true,
      institutionalBooks: false,
    },
    ADMIN_MARKETING: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': false,
      'marketing.manage': true,
      'nexus.manage': false,
      'compliance.manage': false,
      'calendar.manage': false,
      ecosystem: true,
      institutionalBooks: false,
    },
    ADMIN_COMPLIANCE: {
      'users.manage': true,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': false,
      'marketing.manage': false,
      'nexus.manage': false,
      'compliance.manage': true,
      'calendar.manage': false,
      ecosystem: true,
      institutionalBooks: false,
    },
    /**
     * Community & Discord Manager: dueño del embudo y de la comunidad.
     * Puede operar leads, campañas y ver conversaciones; NO toca dinero,
     * usuarios, tenants, compliance ni emisión.
     */
    COMMUNITY_MANAGER: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': true,
      'marketing.manage': true,
      'nexus.manage': false,
      'compliance.manage': false,
      'calendar.manage': true,
      ecosystem: true,
      institutionalBooks: false,
      dealRoom: true,
      hermesQa: true,
    },
    TENANT_ADMIN: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': true,
      'marketing.manage': false,
      'nexus.manage': false,
      'compliance.manage': false,
      'calendar.manage': true,
      ecosystem: true,
      institutionalBooks: false,
    },
    OPERATOR: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': true,
      'marketing.manage': false,
      'nexus.manage': false,
      ecosystem: true,
      institutionalBooks: false,
    },
    MARKETING: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': false,
      'marketing.manage': true,
      'nexus.manage': false,
      ecosystem: true,
      institutionalBooks: false,
    },
    VIEWER: {
      'users.manage': false,
      'tenants.manage': false,
      'finance.manage': false,
      'growth.manage': false,
      'marketing.manage': false,
      'nexus.manage': false,
      ecosystem: true,
      institutionalBooks: false,
    },
  };

  const base = defaultsByRole[role] || defaultsByRole.VIEWER;
  const effective: NexusPermissions = {
    ...base,
    'users.manage': surface === 'ACADEMY' ? false : (overrides?.['users.manage'] !== undefined ? overrides['users.manage'] : base['users.manage']),
    'tenants.manage': surface === 'ACADEMY' ? false : (overrides?.['tenants.manage'] !== undefined ? overrides['tenants.manage'] : base['tenants.manage']),
    'finance.manage': overrides?.['finance.manage'] !== undefined ? overrides['finance.manage'] : base['finance.manage'],
    'growth.manage': overrides?.['growth.manage'] !== undefined ? overrides['growth.manage'] : base['growth.manage'],
    'marketing.manage': overrides?.['marketing.manage'] !== undefined ? overrides['marketing.manage'] : base['marketing.manage'],
    'nexus.manage': surface === 'ACADEMY' ? false : (overrides?.['nexus.manage'] !== undefined ? overrides['nexus.manage'] : base['nexus.manage']),
    'compliance.manage': overrides?.['compliance.manage'] !== undefined ? overrides['compliance.manage'] : base['compliance.manage'],
    'calendar.manage': overrides?.['calendar.manage'] !== undefined ? overrides['calendar.manage'] : base['calendar.manage'],
    ecosystem: true, // Always accessible to authenticated Nexus members
    // 🛡️ SECURITY GUARD: Institutional books NEVER grants via collaborator overrides
    institutionalBooks: role === 'SUPER_ADMIN' && surface === 'ADMIN',
    // Granular Module Overrides
    /**
     * `developer` faltaba aquí: la bandeja de aprobaciones lo escribía en
     * `nexus_collaborators.permissions`, pero al resolver los permisos efectivos
     * se descartaba, así que quedaba `undefined` para siempre. Consecuencia: quien
     * aprobabas seguía viendo "solicita acceso" en /nexus/developers y el módulo
     * no aparecía ni en el sidebar ni en el header (sólo lo veían ADMIN/SUPER_ADMIN).
     * El override explícito manda; el default sigue siendo ADMIN/SUPER_ADMIN.
     */
    developer: overrides?.developer !== undefined ? Boolean(overrides.developer) : (role === 'SUPER_ADMIN' || role === 'ADMIN'),
    academyAdmin: overrides?.academyAdmin !== undefined ? Boolean(overrides.academyAdmin) : (role === 'SUPER_ADMIN' || role === 'ADMIN' || (role as string) === 'MANAGER'),
    dealRoom: overrides?.dealRoom !== undefined ? Boolean(overrides.dealRoom) : (role === 'SUPER_ADMIN' || role === 'ADMIN'),
    settings: overrides?.settings !== undefined ? Boolean(overrides.settings) : (role === 'SUPER_ADMIN' && (surface === 'ADMIN' || surface === 'NEXUS')),
    hermesQa: overrides?.hermesQa !== undefined ? Boolean(overrides.hermesQa) : (role === 'SUPER_ADMIN' || role === 'ADMIN'),
  };

  return effective;
}

/**
 * Resolves canonicalOrgId for a collaborator according to FC-001:
 * 1. SUPER_ADMIN is always scoped to 'pandoras'.
 * 2. For project collaborators, joins project_collaborators with projects table.
 * 3. If request context provides a requested tenant (`x-nexus-tenant` or `x-tenant-id`):
 *    - Verifies that the collaborator is assigned to that tenant.
 *    - If requested tenant is not in the assigned projects, FAILS CLOSED (returns null).
 *      No arbitrary tenant fallback is permitted.
 * 4. Returns projects.organizationId (canonical UUID). Never falls back to arbitrary slug (FC-001).
 */
export async function resolveCollaboratorCanonicalOrgId(
  collaboratorId: number,
  requestedTenant?: string | null
): Promise<string | null> {
  try {
    const assignedProjects = await db
      .select({
        projectId: projectCollaborators.projectId,
        organizationId: projects.organizationId,
        slug: projects.slug,
        assignedAt: projectCollaborators.assignedAt,
      })
      .from(projectCollaborators)
      .leftJoin(projects, eq(projects.slug, projectCollaborators.projectId))
      .where(eq(projectCollaborators.collaboratorId, collaboratorId))
      .orderBy(asc(projectCollaborators.assignedAt));

    if (!assignedProjects || assignedProjects.length === 0) {
      return null;
    }

    if (requestedTenant) {
      const match = assignedProjects.find(
        (p) =>
          p.organizationId === requestedTenant ||
          p.slug === requestedTenant ||
          p.projectId === requestedTenant
      );
      // 🛡️ Fail-closed: if the client requested an unassigned tenant, DENY (do NOT fall back)
      if (!match) {
        return null;
      }
      return match.organizationId ?? null;
    }

    // 🛡️ Fail-closed: Multiple assignments without explicit tenant selection MUST be rejected
    // to prevent arbitrary cross-tenant ambiguity or silent defaulting.
    if (assignedProjects.length > 1) {
      return null;
    }

    // Exactly one assigned project: resolve its canonical organizationId UUID
    const primary = assignedProjects[0];
    return primary?.organizationId ?? null;
  } catch (err: unknown) {
    console.warn('[NexusRBAC] Error resolving canonicalOrgId:', err);
    return null;
  }
}

/**
 * Igual que `resolveCollaboratorCanonicalOrgId`, pero devuelve el **slug** del
 * proyecto (`snarai`, `pandoras`), que es el identificador que usan las tablas
 * operativas (`nexus_tasks.canonical_org_id`, salas, pods, agenda).
 *
 * Por qué existe: el resolver canónico devuelve el UUID de
 * `projects.organization_id` (contrato FC-001). Si el contexto de auth usara ese
 * UUID, cualquier consulta operativa que filtre por slug dejaría de encontrar
 * nada. Este resolver conserva las mismas reglas fail-closed y entrega el
 * identificador que la operación sí entiende.
 */
export async function resolveCollaboratorTenantSlug(
  collaboratorId: number,
  requestedTenant?: string | null
): Promise<string | null> {
  try {
    const assignedProjects = await db
      .select({
        projectId: projectCollaborators.projectId,
        organizationId: projects.organizationId,
        slug: projects.slug,
        assignedAt: projectCollaborators.assignedAt,
      })
      .from(projectCollaborators)
      .leftJoin(projects, eq(projects.slug, projectCollaborators.projectId))
      .where(eq(projectCollaborators.collaboratorId, collaboratorId))
      .orderBy(asc(projectCollaborators.assignedAt));

    if (!assignedProjects || assignedProjects.length === 0) return null;

    if (requestedTenant) {
      const match = assignedProjects.find(
        (p) =>
          p.projectId === requestedTenant ||
          p.slug === requestedTenant ||
          p.organizationId === requestedTenant
      );
      // Fail-closed: pedir un tenant no asignado no cae al primario.
      return match?.slug ?? null;
    }

    // Varias asignaciones sin selección explícita: no se elige por el actor.
    if (assignedProjects.length > 1) return null;

    return assignedProjects[0]?.slug ?? null;
  } catch (err: unknown) {
    console.warn('[NexusRBAC] Error resolving tenant slug:', err);
    return null;
  }
}

/**
 * Resolves current actor's authenticated Nexus role and capability context.
 */
export async function getNexusAuthContext(
  customHeaders?: Headers | null,
  tokenParam?: string | null,
  surface: NexusSurface = 'UNKNOWN'
): Promise<NexusAuthContext> {
  try {
    let reqHeaders: Headers;
    if (customHeaders) {
      reqHeaders = customHeaders;
    } else {
      probeNextHeadersModule();
      if (!nextHeaders) {
        // Ruidoso a propósito: sin esto, "sin sesión" era indistinguible de
        // "la librería no pudo leer la request" y se depuraba a ciegas.
        console.error(
          "[NexusRBAC] Sin headers de request: el llamador debe pasar `await headers()` (next/headers no resuelve en el bundle de servidor)."
        );
      }
      try {
        reqHeaders = nextHeaders ? await nextHeaders() : new Headers();
      } catch {
        reqHeaders = new Headers();
      }
    }

    // Auto-discover surface if UNKNOWN (using server-authoritative headers only, fail-closed against spoofable referer and next-url)
    let resolvedSurface = surface;
    if (resolvedSurface === 'UNKNOWN') {
      const invokePath = reqHeaders.get('x-invoke-path') ?? reqHeaders.get('x-matched-path') ?? '';
      const host = reqHeaders.get('x-forwarded-host') ?? reqHeaders.get('host') ?? '';

      if (invokePath.startsWith('/api/admin') || invokePath.startsWith('/admin')) {
        resolvedSurface = 'ADMIN';
      } else if (invokePath.startsWith('/api/nexus') || invokePath.startsWith('/nexus') || host.startsWith('nexus.')) {
        resolvedSurface = 'NEXUS';
      } else if (invokePath.startsWith('/api/academy') || invokePath.startsWith('/academy') || host.startsWith('academy.')) {
        resolvedSurface = 'ACADEMY';
      } else if (reqHeaders.get('x-tma-surface') === 'true') {
        resolvedSurface = 'TMA';
      }
    }

    // Override the function argument with the discovered surface
    surface = resolvedSurface;

    // 1. Check Web3 Authenticated Session
    const authResult = (await getAuth(reqHeaders)) as {
      session?: { address?: string | null } | null;
      isVerified?: boolean;
    };
    const session = authResult.session;
    const isVerified = Boolean(authResult.isVerified);
    const rawWallet = session?.address ?? reqHeaders.get('x-wallet-address') ?? reqHeaders.get('x-thirdweb-address');
    const sessionWallet = typeof rawWallet === 'string' ? rawWallet.toLowerCase() : null;

    if (sessionWallet && isVerified) {
      const isSuperAdminWallet = isSuperAdmin(sessionWallet);

      if (isSuperAdminWallet) {
        // Resolve completion fields for sovereign SUPER_ADMINISTRATOR so the registration gate
        // (!name && !whatsappPhone) never loops or blocks the operator.
        const [superUser] = await db
          .select({ id: users.id, name: users.name, email: users.email, role: users.role, image: users.image })
          .from(users)
          .where(eq(users.walletAddress, sessionWallet))
          .limit(1);

        let email: string | null = superUser?.email ?? null;
        let name: string | null = superUser?.name ?? null;
        const image: string | null = superUser?.image ?? null;
        let whatsappPhone: string | null = null;

        // Resolve collaborator record via email or admin env list
        const candidateEmails = [
          email,
          ...(process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL ?? process.env.NEXUS_ADMIN_EMAIL ?? '')
            .toLowerCase()
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean),
          'admin@pandoras.finance',
        ].filter(Boolean) as string[];

        let collaboratorId: number | null = null;

        for (const candidate of candidateEmails) {
          try {
            const [collab] = await db
              .select({ id: nexusCollaborators.id, name: nexusCollaborators.name, email: nexusCollaborators.email, whatsappPhone: nexusCollaborators.whatsappPhone })
              .from(nexusCollaborators)
              .where(eq(nexusCollaborators.email, candidate))
              .limit(1);
            if (collab) {
              const cleanCollabName = collab.name?.replace(/\s*\((?:boss|jefe)\)\s*$/i, '').trim();
              name = name ?? cleanCollabName ?? collab.name;
              email = email ?? collab.email;
              collaboratorId = collab.id;
              whatsappPhone = whatsappPhone ?? collab.whatsappPhone;

              // Self-heal: If database record had '(Boss)' in collaborator name, update it cleanly
              if (collab.name && /\s*\((?:boss|jefe)\)\s*$/i.test(collab.name)) {
                db.update(nexusCollaborators)
                  .set({ name: cleanCollabName || 'Marco Muñoz' })
                  .where(eq(nexusCollaborators.id, collab.id))
                  .catch(() => undefined);
              }
              break;
            }
          } catch (collabErr) {
            console.error('[NexusRBAC] Collaborator enrichment failed for admin wallet:', collabErr);
          }
        }

        // Self-heal: Synchronize users.role to 'super_admin' in background if out of sync
        if (superUser && superUser.role !== 'super_admin') {
          db.update(users)
            .set({ role: 'super_admin' })
            .where(eq(users.id, superUser.id))
            .catch(() => undefined);
        }

        const effectiveCleanName = (name ?? process.env.ADMIN_NAME ?? 'Marco Muñoz').replace(/\s*\((?:boss|jefe)\)\s*$/i, '').trim();

        return {
          isAuthenticated: true,
          role: 'SUPER_ADMIN',
          wallet: sessionWallet,
          email: email ?? process.env.ADMIN_EMAIL ?? 'admin@pandoras.finance',
          name: effectiveCleanName || 'Marco Muñoz',
          image,
          whatsappPhone: whatsappPhone ?? process.env.ADMIN_WHATSAPP_PHONE ?? null,
          collaboratorId,
          canonicalOrgId: 'pandoras',
          surface,
          permissions: resolveEffectivePermissions('SUPER_ADMIN', null, surface),
        };
      }

      // Optimizamos: Buscar en la base de datos `users` el rol canónico.
      const userRecords = await db
        .select()
        .from(users)
        .where(eq(users.walletAddress, sessionWallet))
        .limit(1);
      
      const user = userRecords[0];

      // Roles que actúan como "admin/nexus" access
      const validAdminRoles = [
        'super_admin', 
        'admin', 
        'admin_operations', 
        'admin_marketing', 
        'admin_compliance', 
        'tenant_admin', 
        'operator', 
        'marketing', 
        'viewer'
      ];
      
      if (user) {
        let effectiveRole = validAdminRoles.includes(user.role) ? (user.role.toUpperCase() as NexusRole) : null;
        let collaboratorOverrides: NexusPermissionsOverride = {};

        let whatsappPhone: string | null = null;
        let collaboratorId: number | null = null;
        let canonicalOrgId: string | null = null;
        let collaboratorStatus: string | null = null;

        if (user.email) {
          try {
            const collabRecords = await db
              .select({
                id: nexusCollaborators.id,
                name: nexusCollaborators.name,
                role: nexusCollaborators.role,
                permissions: nexusCollaborators.permissions,
                status: nexusCollaborators.status,
                whatsappPhone: nexusCollaborators.whatsappPhone,
                canonicalOrgId: nexusCollaborators.canonicalOrgId,
              })
              .from(nexusCollaborators)
              .where(eq(nexusCollaborators.email, user.email))
              .limit(1);
            if (collabRecords.length > 0 && collabRecords[0]) {
              const c = collabRecords[0];
              collaboratorId = c.id;
              collaboratorStatus = c.status;

              // 🛡️ Fail-closed: Denylisted or rejected collaborator must never authenticate,
              // even if their historical users.role record remains in database
              if (c.status === 'REJECTED' || c.status === 'DISABLED') {
                return {
                  isAuthenticated: false,
                  role: null,
                  surface,
                  permissions: DEFAULT_EMPTY_PERMISSIONS,
                  provisionStatus: c.status as NexusProvisionStatus,
                };
              }

              // Se usa el slug: es el identificador de las tablas operativas.
              // Si no hay membresías explícitas, se cae al tenant propio del
              // colaborador (nunca a un 'pandoras' fijo: eso filtraba datos de la
              // casa a colaboradores de tenants externos).
              canonicalOrgId =
                (await resolveCollaboratorTenantSlug(
                  c.id,
                  reqHeaders.get('x-nexus-tenant') ?? reqHeaders.get('x-tenant-id'),
                )) ?? c.canonicalOrgId ?? null;

              if (!effectiveRole) {
                effectiveRole = (c.role ? c.role.toUpperCase() : 'VIEWER') as NexusRole;
              }
              if (c.permissions) {
                collaboratorOverrides = c.permissions;
              }
              if (c.whatsappPhone) {
                whatsappPhone = c.whatsappPhone;
              }
              if (!user.name && c.name) {
                user.name = c.name;
              }
            }
          } catch (collabErr) {
            // 🛡️ Fail-Closed: si no podemos leer la denylist (REJECTED/DISABLED) el
            // chequeo de revocación no puede garantizarse. Antes se continuaba y el
            // rol se resolvía desde users.role → un revocado podía entrar durante un
            // fallo de DB. Ahora se deniega.
            console.error('[NexusRBAC] Collaborator lookup failed — denying session (fail-closed):', collabErr);
            return {
              isAuthenticated: false,
              role: null,
              surface,
              permissions: DEFAULT_EMPTY_PERMISSIONS,
            };
          }
        }

        if (effectiveRole) {
          return {
            isAuthenticated: true,
            role: effectiveRole,
            wallet: sessionWallet,
            email: user.email,
            name: user.name,
            image: user.image ?? null,
            whatsappPhone,
            collaboratorId,
            canonicalOrgId,
            // 🛡️ P0 Fail-Closed: Ausencia de registro en nexus_collaborators NO concede 'ACTIVE'.
            // Solo SUPER_ADMIN/ADMIN confirmados en users obtienen ACTIVE si no tienen registro previo.
            provisionStatus: (collaboratorStatus ?? (effectiveRole === 'SUPER_ADMIN' || effectiveRole === 'ADMIN' ? 'ACTIVE' : 'PENDING')) as NexusProvisionStatus,
            surface,
            permissions: resolveEffectivePermissions(
              effectiveRole, 
              collaboratorOverrides,
              surface
            ),
          };
        } else {
          // Si conectan su wallet pero no tienen un rol válido ni email enlazado,
          // Y NO tienen un Magic Link Token, los dejamos pasar como PENDING
          // para que puedan llenar el formulario de registro (requireCompletion=true).
          // PERO si tienen un token, dejamos que pase al paso 2 (Magic Link).
          let cookieToken: string | null = null;
          try {
            probeNextHeadersModule();
            const cookieStore = nextCookies ? await nextCookies() : null;
            cookieToken = cookieStore?.get('pandoras_nexus_token')?.value ?? cookieStore?.get('nexus_token')?.value ?? null;
          } catch {
            const rawCookie = reqHeaders.get('cookie') ?? '';
            const match = rawCookie.match(/(?:pandoras_nexus_token|nexus_token)=([^;]+)/);
            if (match?.[1]) cookieToken = decodeURIComponent(match[1]);
          }
          const hasToken = !!(tokenParam ?? cookieToken ?? reqHeaders.get('x-nexus-token') ?? reqHeaders.get('authorization')?.replace(/^Bearer\s+/i, ''));

          if (!hasToken) {
            return {
              isAuthenticated: true,
              role: null,
              wallet: sessionWallet,
              email: user.email,
              name: user.name,
              whatsappPhone: null,
              collaboratorId: null,
              canonicalOrgId: null,
              provisionStatus: 'PENDING',
              surface,
              permissions: DEFAULT_EMPTY_PERMISSIONS,
            };
          }
        }
      } else {
        // El usuario no existe en la tabla users todavía (wallet nueva).
        // Los dejamos pasar como PENDING para el auto-registro, a menos que tengan token.
        let cookieToken: string | null = null;
        try {
          probeNextHeadersModule();
          const cookieStore = nextCookies ? await nextCookies() : null;
          cookieToken = cookieStore?.get('pandoras_nexus_token')?.value ?? cookieStore?.get('nexus_token')?.value ?? null;
        } catch {
          const rawCookie = reqHeaders.get('cookie') ?? '';
          const match = rawCookie.match(/(?:pandoras_nexus_token|nexus_token)=([^;]+)/);
          if (match?.[1]) cookieToken = decodeURIComponent(match[1]);
        }
        const hasToken = !!(tokenParam ?? cookieToken ?? reqHeaders.get('x-nexus-token') ?? reqHeaders.get('authorization')?.replace(/^Bearer\s+/i, ''));

        if (!hasToken) {
          return {
            isAuthenticated: true,
            role: null,
            wallet: sessionWallet,
            email: null,
            name: null,
            whatsappPhone: null,
            collaboratorId: null,
            canonicalOrgId: null,
            provisionStatus: 'PENDING',
            surface,
            permissions: DEFAULT_EMPTY_PERMISSIONS,
          };
        }
      }
    }

    // 2. Check Magic Link / Collaborator Token (from query param, cookie, or header)
    let cookieToken: string | null = null;
    try {
      probeNextHeadersModule();
      const cookieStore = nextCookies ? await nextCookies() : null;
      cookieToken = cookieStore?.get('pandoras_nexus_token')?.value ?? cookieStore?.get('nexus_token')?.value ?? null;
    } catch {
      const rawCookie = reqHeaders.get('cookie') ?? '';
      const match = rawCookie.match(/(?:pandoras_nexus_token|nexus_token)=([^;]+)/);
      if (match?.[1]) cookieToken = decodeURIComponent(match[1]);
    }

    const token = tokenParam ?? cookieToken ?? reqHeaders.get('x-nexus-token') ?? reqHeaders.get('authorization')?.replace(/^Bearer\s+/i, '');

    if (token) {
      const now = new Date();
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const records = await db
        .select()
        .from(nexusCollaborators)
        .where(
          and(
            eq(nexusCollaborators.token, tokenHash),
            gt(nexusCollaborators.expiresAt, now),
            sql`${nexusCollaborators.token} NOT LIKE 'consumed_%'`
          )
        )
        .limit(1);

      const collaborator = records[0];
      if (collaborator) {
        const provisionStatus = (collaborator.status as NexusProvisionStatus) || 'ACTIVE';

        // Provisioning gate: denylisted collaborator (REJECTED/DISABLED) must never
        // authenticate — not even to attempt re-registration.
        if (provisionStatus === 'REJECTED' || provisionStatus === 'DISABLED') {
          return {
            isAuthenticated: false,
            role: null,
            surface,
            permissions: DEFAULT_EMPTY_PERMISSIONS,
            provisionStatus,
          };
        }

        // 🛡️ Fixed Token Lifetime: Do NOT slide expiration.
        // Record access time only without extending token lifetime.
        db.update(nexusCollaborators)
          .set({ lastAccessAt: now })
          .where(eq(nexusCollaborators.id, collaborator.id))
          .catch((err) => console.warn('[NexusRBAC] Notice updating lastAccessAt:', err));

        let role = (collaborator.role as NexusRole) || 'COLLABORATOR';
        const normalizedEmail = (collaborator.email ?? '').toLowerCase().trim();
        const adminEmailsList = [
          (process.env.NEXUS_ADMIN_EMAIL ?? '').toLowerCase(),
          (process.env.ADMIN_EMAIL ?? '').toLowerCase(),
          ...(process.env.ADMIN_EMAILS ? process.env.ADMIN_EMAILS.split(',').map(e => e.trim().toLowerCase()) : []),
          'admin@pandoras.finance',
        ].filter(Boolean);

        if (adminEmailsList.includes(normalizedEmail)) {
          role = 'SUPER_ADMIN';
        }

        let canonicalOrgId: string | null = null;
        if (role === 'SUPER_ADMIN') {
          canonicalOrgId = 'pandoras';
        } else {
          canonicalOrgId =
            (await resolveCollaboratorTenantSlug(
              collaborator.id,
              reqHeaders.get('x-nexus-tenant') ?? reqHeaders.get('x-tenant-id'),
            )) ?? collaborator.canonicalOrgId ?? null;
        }

        const permissions = resolveEffectivePermissions(role, collaborator.permissions, surface);

        let collaboratorImage: string | null = null;
        if (collaborator.email) {
          try {
            const [u] = await db
              .select({ image: users.image })
              .from(users)
              .where(sql`LOWER(${users.email}) = LOWER(${collaborator.email.trim()})`)
              .limit(1);
            if (u?.image) {
              collaboratorImage = u.image;
            }
          } catch {
            // non-blocking
          }
        }

        return {
          isAuthenticated: true,
          role,
          email: collaborator.email,
          name: collaborator.name,
          image: collaboratorImage,
          collaboratorId: collaborator.id,
          canonicalOrgId,
          whatsappPhone: collaborator.whatsappPhone,
          provisionStatus: provisionStatus as NexusProvisionStatus,
          surface,
          permissions,
        };
      } else {
        // Fallback for dynamically generated HMAC iframe tokens
        const { verifyAcademyToken } = await import('@saasfly/nexus-deals-sdk');
        const hmac = await verifyAcademyToken(token);
        if (hmac.valid) {
          // 🛡️ Confinement: Academy tokens can only grant elevated roles strictly within ACADEMY surface.
          // In NEXUS or ADMIN surfaces, an Academy token must never escalate to ADMIN.
          const isAcademySurface = surface === 'ACADEMY';
          const role: NexusRole = (isAcademySurface && hmac.role === 'admin') ? 'ADMIN' : 'VIEWER';
          const effectiveSurface = isAcademySurface ? 'ACADEMY' : surface;
          return {
            isAuthenticated: true,
            role,
            surface: effectiveSurface,
            permissions: resolveEffectivePermissions(role, {}, effectiveSurface),
            email: hmac.email,
            name: hmac.email?.split('@')[0] ?? 'Sovereign Actor',
            wallet: null
          };
        }
      }
    }

    // 3. Unauthenticated Default
    return {
      isAuthenticated: false,
      role: null,
      surface,
      permissions: DEFAULT_EMPTY_PERMISSIONS,
    };
  } catch (err: unknown) {
    console.error('[NexusRBAC] Error resolving auth context:', err);
    return {
      isAuthenticated: false,
      role: null,
      surface,
      permissions: DEFAULT_EMPTY_PERMISSIONS,
    };
  }
}

/**
 * Simple helper to check if actor has a specific capability.
 */
export function checkNexusPermission(
  ctx: NexusAuthContext,
  permission: keyof NexusPermissions
): boolean {
  if (!ctx.isAuthenticated || !ctx.permissions) return false;
  return Boolean(ctx.permissions[permission]);
}
