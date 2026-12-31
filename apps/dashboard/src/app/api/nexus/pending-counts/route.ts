import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { requireNexusAdmin } from '@saasfly/hermes-core';
import { db, and, count, eq, or } from '@saasfly/db-core';
import { agentA2aRequests, nexusApprovals } from '@saasfly/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 🔔 Contadores de la bandeja de Nexus
 *
 * Lo consume el badge del sidebar. Devuelve **sólo números** y sólo para
 * administradores: es un indicador de UI, no una fuente de datos.
 *
 * Cada contador corresponde a una cola que se atiende en `/nexus/ops?tab=approvals`:
 *   - `approvals` → propuestas de gobernanza (`nexus_approvals`, scope tenant).
 *   - `a2a`       → altas de agente A2A esperando aprobación.
 */
export async function GET(req: Request) {
  const auth = await getNexusAuthContext(req.headers);
  if (!auth.isAuthenticated || !auth.collaboratorId) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const isAdmin = await requireNexusAdmin(req);
  if (!isAdmin) {
    // Sin admin no hay cola que mostrar; el sidebar no pinta badge.
    return NextResponse.json({ ok: true, approvals: 0, a2a: 0, total: 0 });
  }

  const orgId = auth.canonicalOrgId || 'pandoras';
  // Debe contar EXACTAMENTE lo que muestra /api/nexus/approvals: lo interno de
  // la organización + (para ADMIN/SUPER_ADMIN) las aprobaciones de tenants.
  const isAdminRole = auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN';

  const [approvalsRow] = await db
    .select({ value: count() })
    .from(nexusApprovals)
    .where(
      isAdminRole
        ? and(
            eq(nexusApprovals.status, 'PENDING'),
            or(
              eq(nexusApprovals.scope, 'tenant'),
              and(
                eq(nexusApprovals.canonicalOrgId, orgId),
                eq(nexusApprovals.scope, 'internal'),
              ),
            ),
          )
        : and(
            eq(nexusApprovals.status, 'PENDING'),
            eq(nexusApprovals.canonicalOrgId, orgId),
            eq(nexusApprovals.scope, 'internal'),
          ),
    );

  const [a2aRow] = await db
    .select({ value: count() })
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.status, 'PENDING'));

  const approvals = Number(approvalsRow?.value ?? 0);
  const a2a = Number(a2aRow?.value ?? 0);

  return NextResponse.json({ ok: true, approvals, a2a, total: approvals + a2a });
}
