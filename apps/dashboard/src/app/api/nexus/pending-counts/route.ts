import { NextResponse } from 'next/server';
import { getNexusAuthContext } from '@saasfly/shared';
import { requireNexusAdmin } from '@saasfly/hermes-core';
import { db, and, count, eq } from '@saasfly/db-core';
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
  // El dueño de la plataforma resuelve aprobaciones de cualquier tenant (igual que
  // el PATCH de /api/nexus/approvals): su contador no puede ir filtrado por org.
  const isSuperAdmin = auth.role === 'SUPER_ADMIN';

  const [approvalsRow] = await db
    .select({ value: count() })
    .from(nexusApprovals)
    .where(
      isSuperAdmin
        ? eq(nexusApprovals.status, 'PENDING')
        : and(eq(nexusApprovals.status, 'PENDING'), eq(nexusApprovals.canonicalOrgId, orgId)),
    );

  const [a2aRow] = await db
    .select({ value: count() })
    .from(agentA2aRequests)
    .where(eq(agentA2aRequests.status, 'PENDING'));

  const approvals = Number(approvalsRow?.value ?? 0);
  const a2a = Number(a2aRow?.value ?? 0);

  return NextResponse.json({ ok: true, approvals, a2a, total: approvals + a2a });
}
