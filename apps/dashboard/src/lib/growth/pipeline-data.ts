import { db } from "@saasfly/db";
import { marketingLeads, nexusCollaborators, nexusDealPods, projectCollaborators, projects } from "@saasfly/db/schema";
import { and, eq, inArray, or, desc } from "@saasfly/db-core";
import type { LeadStage, TenantLeadDTO } from "@saasfly/shared";
import type { NexusAuthContext } from "@saasfly/shared";

/**
 * Datos del pipeline por tenant.
 *
 * Vive aquí y no en la ruta para que la página (server component) y la API usen
 * la MISMA consulta. Antes la página pedía por HTTP sin sesión y siempre caía en
 * "sin prospectos": el CRM parecía vacío aunque hubiera leads.
 *
 * Regla multi-tenant: todo se filtra por el proyecto del slug. Nada de listas
 * globales de responsables ni de pods.
 */

const STAGE_FROM_DB: Record<string, LeadStage> = {
  LEAD: 'DISCOVERY',
  QUALIFIED: 'QUALIFIED',
  ASSESSMENT: 'PRESENTATION',
  PROPOSAL: 'NEGOTIATION',
  CLOSED_WON: 'CLOSED_WON',
  CLOSED_LOST: 'CLOSED_LOST',
};

const STAGE_LABEL: Record<LeadStage, string> = {
  DISCOVERY: 'Descubrimiento',
  QUALIFIED: 'Calificado',
  PRESENTATION: 'Presentación',
  NEGOTIATION: 'Negociación',
  CLOSED_WON: 'Ganado',
  CLOSED_LOST: 'Perdido',
};

export interface TenantPipeline {
  leads: TenantLeadDTO[];
  stages: Array<{ id: LeadStage; label: string; count: number; totalValue: number }>;
}

export async function loadTenantPipeline(slug: string): Promise<TenantPipeline> {
  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();

  const [project] = cleanSlug
    ? await db
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.slug, cleanSlug))
        .limit(1)
    : [];

  const empty: TenantPipeline = {
    leads: [],
    stages: (Object.keys(STAGE_LABEL) as LeadStage[]).map((id) => ({
      id,
      label: STAGE_LABEL[id],
      count: 0,
      totalValue: 0,
    })),
  };

  if (!project) return empty;

  const rows = await db
    .select()
    .from(marketingLeads)
    .where(and(eq(marketingLeads.projectId, project.id), eq(marketingLeads.isDeleted, false)))
    .orderBy(desc(marketingLeads.createdAt))
    .limit(100);

  const ownerIds = Array.from(
    new Set(rows.map((l) => l.ownerCollaboratorId).filter((v): v is number => typeof v === 'number')),
  );
  const owners = ownerIds.length
    ? await db
        .select({ id: nexusCollaborators.id, name: nexusCollaborators.name, email: nexusCollaborators.email })
        .from(nexusCollaborators)
        .where(inArray(nexusCollaborators.id, ownerIds))
    : [];
  const ownerById = new Map(owners.map((o) => [o.id, o.name || o.email]));

  const leads: TenantLeadDTO[] = rows.map((l) => ({
    id: String(l.id),
    name: l.name || l.email || `Lead ${String(l.id).slice(0, 6)}`,
    email: l.email || undefined,
    phone: l.phoneNumber || undefined,
    stage: STAGE_FROM_DB[String(l.crmStage)] ?? 'DISCOVERY',
    source: l.source || 'sin origen',
    score: Number(l.score ?? 0),
    tags: l.quality ? [String(l.quality)] : [],
    estimatedValue: l.conversionValue != null ? Number(l.conversionValue) : undefined,
    lastInteractionAt: l.lastEngagementAt ? l.lastEngagementAt.toISOString() : undefined,
    createdAt: l.createdAt.toISOString(),
    consent: Boolean(l.consent),
    quality: l.quality ? String(l.quality) : undefined,
    lastAction: l.lastAction ?? null,
    nextStep: l.nextStep ?? null,
    nextStepDueAt: l.nextStepDueAt ? l.nextStepDueAt.toISOString() : null,
    ownerCollaboratorId: l.ownerCollaboratorId ?? null,
    ownerName: l.ownerCollaboratorId ? ownerById.get(l.ownerCollaboratorId) ?? null : null,
    notes: (l.metadata as Record<string, unknown> | null)?.notes
      ? String((l.metadata as Record<string, unknown>).notes)
      : null,
  }));

  const stages = (Object.keys(STAGE_LABEL) as LeadStage[]).map((id) => {
    const matching = leads.filter((lead) => lead.stage === id);
    return {
      id,
      label: STAGE_LABEL[id],
      count: matching.length,
      totalValue: matching.reduce((sum, lead) => sum + (lead.estimatedValue ?? 0), 0),
    };
  });

  return { leads, stages };
}

/**
 * ¿Puede este actor operar el tenant `slug`?
 *
 * - SUPER_ADMIN/ADMIN: sí (operación de la casa).
 * - Cualquiera con membresía explícita en `project_collaborators` para ese slug.
 * - Si su tenant resuelto es el mismo.
 */
export async function canAccessTenant(auth: NexusAuthContext, slug: string): Promise<boolean> {
  if (!auth.isAuthenticated) return false;
  if (auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN') return true;

  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();
  if (!cleanSlug) return false;
  if (auth.canonicalOrgId === cleanSlug) return true;

  if (!auth.collaboratorId) return false;
  const [membership] = await db
    .select({ projectId: projectCollaborators.projectId })
    .from(projectCollaborators)
    .where(
      and(
        eq(projectCollaborators.collaboratorId, auth.collaboratorId),
        eq(projectCollaborators.projectId, cleanSlug),
      ),
    )
    .limit(1);

  return Boolean(membership);
}

/** Colaboradores que pueden ser responsables en este tenant. */
export async function tenantOwnerOptions(
  slug: string,
): Promise<Array<{ id: number; name: string }>> {
  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();
  if (!cleanSlug) return [];

  const roster = await db
    .select({ id: projectCollaborators.collaboratorId })
    .from(projectCollaborators)
    .where(eq(projectCollaborators.projectId, cleanSlug))
    .catch(() => [] as Array<{ id: number }>);
  const rosterIds = roster.map((r) => r.id);

  return db
    .select({ id: nexusCollaborators.id, name: nexusCollaborators.name })
    .from(nexusCollaborators)
    .where(
      and(
        eq(nexusCollaborators.status, 'ACTIVE'),
        rosterIds.length
          ? or(eq(nexusCollaborators.canonicalOrgId, cleanSlug), inArray(nexusCollaborators.id, rosterIds))
          : eq(nexusCollaborators.canonicalOrgId, cleanSlug),
      ),
    )
    .limit(50);
}

/** Pods del tenant (sólo los suyos). */
export async function tenantPodOptions(
  slug: string,
): Promise<Array<{ code: string; displayName: string }>> {
  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();
  if (!cleanSlug) return [];

  return db
    .select({ code: nexusDealPods.code, displayName: nexusDealPods.displayName })
    .from(nexusDealPods)
    .where(and(eq(nexusDealPods.status, 'ACTIVE'), eq(nexusDealPods.canonicalOrgId, cleanSlug)))
    .limit(20);
}
