import { db, organizations, organizationMembers, organizationProjects, projects, eq, and, sql } from '@saasfly/db-core';

export interface OrganizationProjectSummary {
  projectId: number;
  slug: string;
  title: string;
  status: string;
  applicantEmail: string | null;
  portalUrl: string;
  marketplaceUrl: string;
}

export interface OrganizationMemberSummary {
  id: string;
  email: string;
  role: string;
  status: string;
}

export interface OrganizationWorkspace {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string | null;
  createdAt: string | null;
  projects: OrganizationProjectSummary[];
  members: OrganizationMemberSummary[];
}

function slugify(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '') || 'my-org';
}

async function uniqueOrganizationSlug(base: string): Promise<string> {
  const clean = slugify(base);
  for (let i = 1; i <= 50; i++) {
    const candidate = i === 1 ? clean : `${clean}-${i}`;
    const [existing] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `${clean}-${Date.now().toString(36)}`;
}

async function loadWorkspace(organizationId: string): Promise<OrganizationWorkspace | null> {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId)).limit(1);
  if (!org) return null;
  const projectRows = await db
    .select({
      projectId: projects.id,
      slug: projects.slug,
      title: projects.title,
      status: projects.status,
      applicantEmail: projects.applicantEmail,
    })
    .from(organizationProjects)
    .innerJoin(projects, eq(projects.id, organizationProjects.projectId))
    .where(eq(organizationProjects.organizationId, organizationId));
  const memberRows = await db
    .select({
      id: organizationMembers.id,
      email: organizationMembers.email,
      role: organizationMembers.role,
      status: organizationMembers.status,
    })
    .from(organizationMembers)
    .where(eq(organizationMembers.organizationId, organizationId));

  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    ownerEmail: org.ownerEmail ?? null,
    createdAt: org.createdAt ? new Date(org.createdAt).toISOString() : null,
    projects: projectRows
      .map((p) => ({
        projectId: Number(p.projectId),
        slug: p.slug,
        title: p.title,
        status: String(p.status),
        applicantEmail: p.applicantEmail ?? null,
        portalUrl: `/portal/${p.slug}`,
        marketplaceUrl: `/marketplace/${p.slug}`,
      }))
      .sort((a, b) => a.projectId - b.projectId),
    members: memberRows,
  };
}

/** Devuelve la organización vinculada a un proyecto (o null si aún no tiene). */
export async function getOrganizationForProject(projectId: number): Promise<OrganizationWorkspace | null> {
  const [link] = await db
    .select({ organizationId: organizationProjects.organizationId })
    .from(organizationProjects)
    .where(eq(organizationProjects.projectId, projectId))
    .limit(1);
  if (!link) return null;
  return loadWorkspace(link.organizationId);
}

/**
 * Crea automáticamente una organización "My Org" si el proyecto aún no tiene
 * ninguna y lo vincula. Idempotente; respeta una org existente.
 */
export async function ensureOrganizationForProject(input: {
  projectId: number;
  projectTitle?: string | null;
  ownerEmail?: string | null;
  organizationName?: string | null;
  organizationSlug?: string | null;
}): Promise<OrganizationWorkspace> {
  const existing = await getOrganizationForProject(input.projectId);
  if (existing) return existing;

  const name = (input.organizationName || 'My Org').trim() || 'My Org';
  const baseSlug = input.organizationSlug || 'my-org';
  const slug = await uniqueOrganizationSlug(baseSlug);
  const ownerEmail = input.ownerEmail ? input.ownerEmail.trim().toLowerCase() : null;

  const [created] = await db
    .insert(organizations)
    .values({ name, slug, ownerEmail, updatedAt: new Date() })
    .returning();
  if (!created) throw new Error('ORGANIZATION_CREATE_FAILED');
  await db
    .insert(organizationProjects)
    .values({ organizationId: created.id, projectId: input.projectId })
    .onConflictDoNothing();
  if (ownerEmail) {
    await db
      .insert(organizationMembers)
      .values({ organizationId: created.id, email: ownerEmail, role: 'owner', status: 'ACTIVE', updatedAt: new Date() })
      .onConflictDoNothing();
  }
  const workspace = await loadWorkspace(created.id);
  if (!workspace) throw new Error('ORGANIZATION_LOAD_FAILED');
  return workspace;
}

/** Lista organizaciones de un email (para selector/lista de organizaciones). */
export async function listOrganizationsForEmail(email: string | null | undefined): Promise<OrganizationWorkspace[]> {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || !clean.includes('@')) return [];
  const rows = await db
    .select({ organizationId: organizations.id })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
    .where(
      and(
        sql`lower(${organizationMembers.email}) = ${clean}`,
        eq(organizationMembers.status, 'ACTIVE'),
      ),
    );
  const out: OrganizationWorkspace[] = [];
  for (const row of rows) {
    const ws = await loadWorkspace(row.organizationId);
    if (ws) out.push(ws);
  }
  return out;
}

export async function updateOrganization(input: {
  organizationId: string;
  name: string;
  slug?: string | null;
}): Promise<OrganizationWorkspace> {
  const name = String(input.name || '').trim();
  if (name.length < 2 || name.length > 80) throw new Error('VALIDATION_ERROR: El nombre debe tener 2–80 caracteres.');
  const current = await loadWorkspace(input.organizationId);
  if (!current) throw new Error('ORGANIZATION_NOT_FOUND');

  let nextSlug = current.slug;
  if (input.slug && slugify(input.slug) !== current.slug) {
    const candidate = slugify(input.slug);
    const [conflict] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, candidate))
      .limit(1);
    if (conflict && conflict.id !== current.id) {
      throw new Error('SLUG_TAKEN: Ese slug ya está en uso por otra organización.');
    }
    nextSlug = candidate;
  }

  await db
    .update(organizations)
    .set({ name, slug: nextSlug, updatedAt: new Date() })
    .where(eq(organizations.id, current.id));
  const updated = await loadWorkspace(current.id);
  if (!updated) throw new Error('ORGANIZATION_NOT_FOUND');
  return updated;
}

export { loadWorkspace as getOrganizationWorkspace };
