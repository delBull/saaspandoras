import { db, organizations, organizationMembers, organizationProjects, projects, eq, and, sql } from '@saasfly/db-core';

export interface OrganizationProjectCandidate {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  projectId: number;
  projectSlug: string;
  projectTitle: string;
}

/**
 * Resuelve los proyectos/tenants a los que un email puede entrar vía
 * organización (`organization_members` → `organization_projects`).
 * Fuente de autoridad para acceso multi-org (un email, varios tenants).
 */
export async function listOrganizationProjectsForEmail(email: string): Promise<OrganizationProjectCandidate[]> {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || !clean.includes('@')) return [];
  const rows = await db
    .select({
      organizationId: organizations.id,
      organizationName: organizations.name,
      organizationSlug: organizations.slug,
      projectId: projects.id,
      projectSlug: projects.slug,
      projectTitle: projects.title,
    })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
    .innerJoin(organizationProjects, eq(organizationProjects.organizationId, organizations.id))
    .innerJoin(projects, eq(projects.id, organizationProjects.projectId))
    .where(
      and(
        sql`lower(${organizationMembers.email}) = ${clean}`,
        eq(organizationMembers.status, 'ACTIVE'),
        eq(projects.isDeleted, false),
      ),
    );
  return rows.map((r) => ({
    organizationId: r.organizationId,
    organizationName: r.organizationName,
    organizationSlug: r.organizationSlug,
    projectId: Number(r.projectId),
    projectSlug: r.projectSlug,
    projectTitle: r.projectTitle,
  }));
}

export function groupOrganizationCandidates(candidates: OrganizationProjectCandidate[]) {
  const map = new Map<
    string,
    {
      organizationId: string;
      organizationName: string;
      organizationSlug: string;
      projects: Array<{ slug: string; title: string; projectId: number }>;
    }
  >();
  for (const c of candidates) {
    const existing = map.get(c.organizationId) ?? {
      organizationId: c.organizationId,
      organizationName: c.organizationName,
      organizationSlug: c.organizationSlug,
      projects: [],
    };
    if (!existing.projects.some((p) => p.projectId === c.projectId)) {
      existing.projects.push({ slug: c.projectSlug, title: c.projectTitle, projectId: c.projectId });
    }
    map.set(c.organizationId, existing);
  }
  return Array.from(map.values());
}
