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
  DISCOVERY: 'DISCOVERY',
  QUALIFIED: 'QUALIFIED',
  ENGAGED: 'QUALIFIED',
  ASSESSMENT: 'PRESENTATION',
  PRESENTATION: 'PRESENTATION',
  PROPOSAL: 'NEGOTIATION',
  NEGOTIATION: 'NEGOTIATION',
  CLOSED_WON: 'CLOSED_WON',
  CLOSED_LOST: 'CLOSED_LOST',
  NURTURING: 'DISCOVERY',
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

export type PipelineVerticalFilter = 'all' | 'hermes' | 'growth' | 'rwa';

const KNOWN_VERTICALS = new Set(['hermes', 'growth', 'rwa']);

export function normalizeVerticalFilter(raw: unknown): PipelineVerticalFilter {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return KNOWN_VERTICALS.has(value) ? (value as PipelineVerticalFilter) : 'all';
}

/**
 * Vertical del lead: manda `metadata.vertical`; para leads anteriores a la
 * captura vertical se deriva de tags/origen reales, sin inventar.
 */
function resolveLeadVertical(
  meta: Record<string, unknown>,
  metaTags: string[],
  source: string | null,
): string | null {
  const declared = typeof meta.vertical === 'string' ? meta.vertical.trim().toLowerCase() : '';
  if (KNOWN_VERTICALS.has(declared)) return declared.toUpperCase();

  const tokens = [
    ...metaTags.map((tag) => tag.toUpperCase()),
    ...(source ? [source.toUpperCase()] : []),
  ];
  if (tokens.some((token) => token.includes('RWA'))) return 'RWA';
  if (tokens.some((token) => token.includes('HERMES'))) return 'HERMES';
  if (tokens.some((token) => token.includes('GROWTH'))) return 'GROWTH';
  return null;
}

/**
 * Contexto inicial del lead cuando viene de una landing vertical.
 *
 * Sólo usa campos reales que el formulario mandó en `metadata`: si no hay
 * ninguno, devuelve cadena vacía en lugar de inventar texto.
 */
function buildLeadNotes(meta: Record<string, unknown>): string {
  const lines: string[] = [];
  const label = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value.trim() : null;

  const company = label(meta.company);
  const role = label(meta.role);
  const interest = label(meta.interest);
  const message = label(meta.message);

  if (company) lines.push(`Empresa: ${company}`);
  if (role) lines.push(`Rol: ${role}`);
  if (interest) lines.push(`Interés: ${interest}`);
  if (message) lines.push(message);
  return lines.join("\n");
}

export async function loadTenantPipeline(
  slug: string,
  options?: { vertical?: PipelineVerticalFilter | string | null },
): Promise<TenantPipeline> {
  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();
  const verticalFilter = normalizeVerticalFilter(options?.vertical);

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

  const leads: TenantLeadDTO[] = rows.map((l) => {
    const meta = (l.metadata as Record<string, unknown> | null) ?? {};
    const metaTags = Array.isArray(meta.tags)
      ? meta.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
      : [];
    const vertical = resolveLeadVertical(meta, metaTags, l.source ?? null);
    const tags = Array.from(
      new Set([
        ...(l.quality ? [String(l.quality)] : []),
        ...metaTags,
        ...(vertical ? [`B2B_${vertical}`, `VERTICAL_${vertical}`] : []),
      ]),
    );

    const notes = typeof meta.notes === "string" && meta.notes.trim()
      ? meta.notes
      : buildLeadNotes(meta);

    return {
      id: String(l.id),
      name: l.name || l.email || `Lead ${String(l.id).slice(0, 6)}`,
      email: l.email || undefined,
      phone: l.phoneNumber || undefined,
      stage: STAGE_FROM_DB[String(l.crmStage)] ?? 'DISCOVERY',
      source: l.source || 'sin origen',
      score: Number(l.score ?? 0),
      tags,
      vertical: vertical ?? null,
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
      notes: notes || null,
    };
  });

  const visibleLeads =
    verticalFilter === 'all'
      ? leads
      : leads.filter((lead) => (lead.vertical ?? '').toLowerCase() === verticalFilter);

  const stages = (Object.keys(STAGE_LABEL) as LeadStage[]).map((id) => {
    const matching = visibleLeads.filter((lead) => lead.stage === id);
    return {
      id,
      label: STAGE_LABEL[id],
      count: matching.length,
      totalValue: matching.reduce((sum, lead) => sum + (lead.estimatedValue ?? 0), 0),
    };
  });

  return { leads: visibleLeads, stages };
}

/**
 * ¿Puede este actor operar el tenant `slug`?
 *
 * Modelo del sistema: los **tenants viven en dash** (su portal, su instalación) y
 * los **colaboradores son de Pandora's** (Nexus). No son lo mismo y no se anidan.
 *
 *  - Equipo de Pandora's con `growth.manage`: opera el CRM de cualquier tenant.
 *  - Usuario del portal del tenant: sólo el suyo (eso lo valida la sesión de portal
 *    antes de llamar aquí).
 *  - Cualquiera cuyo tenant resuelto coincida con el slug.
 */
export async function canAccessTenant(auth: NexusAuthContext, slug: string): Promise<boolean> {
  if (!auth.isAuthenticated) return false;

  const cleanSlug = String(slug || '').replace(/^org_/, '').trim();
  if (!cleanSlug) return false;

  if (auth.canonicalOrgId === cleanSlug) return true;

  const houseRoles = ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS', 'ADMIN_MARKETING', 'MARKETING', 'OPERATOR'];
  if (auth.role && houseRoles.includes(auth.role) && auth.permissions?.['growth.manage']) {
    return true;
  }

  return false;
}

/**
 * Responsables posibles: el equipo de Pandora's que opera el CRM.
 *
 * Los colaboradores pertenecen a Pandora's, no a cada tenant; por eso no se
 * filtran por organización del lead. Un tenant no necesita colaboradores propios
 * para tener CRM.
 */
export async function tenantOwnerOptions(
  _slug?: string,
): Promise<Array<{ id: number; name: string }>> {
  return db
    .select({ id: nexusCollaborators.id, name: nexusCollaborators.name })
    .from(nexusCollaborators)
    .where(and(eq(nexusCollaborators.status, 'ACTIVE'), eq(nexusCollaborators.canonicalOrgId, 'pandoras')))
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
