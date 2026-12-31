import { db } from '@saasfly/db';
import { nexusTasks, nexusApprovals, nexusIncidents, nexusCollaborators } from '@saasfly/db/schema';
import { eq, desc, and, or } from "@saasfly/db-core";

export async function getTasks(canonicalOrgId: string, assigneeCollaboratorId?: number, category?: string) {
  const query = db
    .select({
      id: nexusTasks.id,
      canonicalOrgId: nexusTasks.canonicalOrgId,
      title: nexusTasks.title,
      description: nexusTasks.description,
      status: nexusTasks.status,
      priority: nexusTasks.priority,
      visibility: nexusTasks.visibility,
      category: nexusTasks.category,
      assigneeCollaboratorId: nexusTasks.assigneeCollaboratorId,
      assigneeName: nexusCollaborators.name,
      assigneeEmail: nexusCollaborators.email,
      dueDate: nexusTasks.dueDate,
      claimedAt: nexusTasks.claimedAt,
      completedAt: nexusTasks.completedAt,
      cancelledAt: nexusTasks.cancelledAt,
      createdAt: nexusTasks.createdAt,
      updatedAt: nexusTasks.updatedAt,
    })
    .from(nexusTasks)
    .leftJoin(nexusCollaborators, eq(nexusTasks.assigneeCollaboratorId, nexusCollaborators.id))
    .where(
      and(
        eq(nexusTasks.canonicalOrgId, canonicalOrgId),
        assigneeCollaboratorId ? eq(nexusTasks.assigneeCollaboratorId, assigneeCollaboratorId) : undefined,
        // Filtro por área: marketing, ventas, producto, operación…
        category ? eq(nexusTasks.category, category.toUpperCase()) : undefined,
      ),
    )
    .orderBy(desc(nexusTasks.createdAt));

  return query;
}

/**
 * Aprobaciones de una organización, por **ámbito**.
 *
 * `internal` = operación de Pandora's (accesos, agentes, deal pods).
 * `tenant`   = media y publicaciones del tenant (Growth OS del tenant).
 * `deal`     = NDA/POF/OM de un deal pod.
 */
export async function getApprovals(
  canonicalOrgId: string,
  scope: 'internal' | 'tenant' | 'deal' = 'internal',
) {
  return db
    .select()
    .from(nexusApprovals)
    .where(and(eq(nexusApprovals.canonicalOrgId, canonicalOrgId), eq(nexusApprovals.scope, scope)))
    .orderBy(desc(nexusApprovals.createdAt));
}

/**
 * Bandeja visible del Nexus: aprobaciones internas de la organización + (para
 * ADMIN/SUPER_ADMIN) las aprobaciones de tenants que también pueden resolver.
 * Antes el badge contaba tenants que la lista no mostraba.
 */
export async function getVisibleApprovals(canonicalOrgId: string, includeAllTenants: boolean) {
  return db
    .select()
    .from(nexusApprovals)
    .where(
      includeAllTenants
        ? or(
            and(
              eq(nexusApprovals.canonicalOrgId, canonicalOrgId),
              eq(nexusApprovals.scope, 'internal'),
            ),
            eq(nexusApprovals.scope, 'tenant'),
          )
        : and(
            eq(nexusApprovals.canonicalOrgId, canonicalOrgId),
            eq(nexusApprovals.scope, 'internal'),
          ),
    )
    .orderBy(desc(nexusApprovals.createdAt));
}

export async function getIncidents(canonicalOrgId: string) {
  return db
    .select()
    .from(nexusIncidents)
    .where(eq(nexusIncidents.canonicalOrgId, canonicalOrgId))
    .orderBy(desc(nexusIncidents.createdAt));
}
