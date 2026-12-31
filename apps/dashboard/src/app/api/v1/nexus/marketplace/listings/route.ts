import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getNexusAuthContext } from '@saasfly/shared';
import { getAuth, isAdmin } from '@saasfly/auth-sdk';
import { db, marketplaceListings, projects, eq, and, desc } from '@saasfly/db-core';
import {
  isReservedOrTestSlug,
  normalizeCategory,
  normalizeCta,
  normalizeLinks,
  normalizePlatforms,
} from '@/lib/marketplace/listings';
import {
  canCurateTransition,
  evaluatePublishPreconditions,
  type CurationAction,
} from '@/lib/marketplace/curation';
import { recordActionEvent } from '@/lib/governance/action-ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CATEGORIES = [
  'RWA_REAL_ESTATE',
  'FITNESS',
  'LIFESTYLE_REWARDS',
  'ANIMAL_RESCUE_FAUNA',
  'SAAS_SOFTWARE',
  'GROWTH_SERVICES',
  'OTHER',
] as const;

const httpsUrl = z
  .string()
  .trim()
  .url()
  .refine((v) => v.startsWith('https://'), 'Debe ser URL https');

const contentSchema = z.object({
  id: z.string().uuid().optional(),
  tenantSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,80}$/, 'tenantSlug inválido'),
  title: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(180).nullable().optional(),
  description: z.string().trim().min(10).max(2800),
  category: z.enum(CATEGORIES),
  iconUrl: httpsUrl.nullable().optional(),
  coverUrl: httpsUrl.nullable().optional(),
  screenshots: z.array(httpsUrl).max(12).optional(),
  platforms: z.array(z.enum(['ios', 'android', 'web', 'telegram'])).max(4).optional(),
  links: z
    .object({
      iosAppStore: httpsUrl.nullable().optional(),
      googlePlay: httpsUrl.nullable().optional(),
      web: httpsUrl.nullable().optional(),
      deepLink: z.string().trim().max(500).nullable().optional(),
    })
    .optional(),
  cta: z
    .object({
      label: z.string().trim().min(1).max(60),
      mode: z.enum(['OPEN_APP', 'INSTALL', 'VIEW_PROJECT', 'REQUEST_ACCESS', 'CONTACT']),
    })
    .optional(),
  badges: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
  featured: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(['SUBMIT', 'APPROVE', 'REQUEST_CHANGES', 'REJECT', 'PUBLISH', 'SUSPEND', 'ARCHIVE']),
  note: z.string().trim().max(500).optional(),
});

async function requireCurator(request: Request): Promise<{ actor: string; orgId: string } | null> {
  try {
    const nexus = await getNexusAuthContext(request.headers);
    const canManage =
      nexus.permissions?.['nexus.manage'] ||
      nexus.permissions?.['growth.manage'] ||
      nexus.role === 'SUPER_ADMIN' ||
      nexus.role === 'ADMIN' ||
      (nexus.role as string) === 'OWNER';
    if (nexus.isAuthenticated && canManage) {
      return {
        actor: nexus.collaboratorId
          ? `collaborator:${nexus.collaboratorId}`
          : `nexus:${nexus.wallet || nexus.email || 'admin'}`,
        orgId: String(nexus.canonicalOrgId || 'pandoras'),
      };
    }
  } catch {
    // sigue con sesión admin clásica
  }

  try {
    const { session } = await getAuth();
    if (session?.address && (await isAdmin(session.address))) {
      return { actor: `admin:${session.address.toLowerCase()}`, orgId: 'pandoras' };
    }
  } catch {
    return null;
  }
  return null;
}

async function resolveTenantProject(tenantSlug: string) {
  const rows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      organizationId: projects.organizationId,
      isDeleted: projects.isDeleted,
      isSimulationMode: projects.isSimulationMode,
      status: projects.status,
    })
    .from(projects)
    .where(eq(projects.slug, tenantSlug))
    .limit(1);
  return rows[0] ?? null;
}

/** GET /api/v1/nexus/marketplace/listings — todas las fichas (curación). */
export async function GET(request: Request) {
  const curator = await requireCurator(request);
  if (!curator) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const rows = await db
      .select()
      .from(marketplaceListings)
      .orderBy(desc(marketplaceListings.updatedAt))
      .limit(200);
    return NextResponse.json({ ok: true, listings: rows }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[nexus/marketplace/listings] GET:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

/** POST — crea ficha en DRAFT o edita contenido (sin aprobar ni publicar). */
export async function POST(request: Request) {
  const curator = await requireCurator(request);
  if (!curator) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = contentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID_INPUT', message: parsed.error.issues[0]?.message ?? 'Datos inválidos' },
      { status: 400 },
    );
  }
  const data = parsed.data;

  if (isReservedOrTestSlug(data.tenantSlug)) {
    return NextResponse.json(
      { error: 'RESERVED_OR_TEST_SLUG', message: 'El tenant es privado, demo/test o reservado.' },
      { status: 400 },
    );
  }

  const project = await resolveTenantProject(data.tenantSlug);
  if (!project || project.isDeleted) {
    return NextResponse.json(
      { error: 'TENANT_PROJECT_NOT_FOUND', message: 'No existe un proyecto para tenantSlug.' },
      { status: 400 },
    );
  }
  if (project.isSimulationMode) {
    return NextResponse.json(
      { error: 'SIMULATION_TENANT_NOT_ALLOWED', message: 'Los tenants en simulación no se publican.' },
      { status: 400 },
    );
  }

  const links = normalizeLinks(data.links ?? {}) as unknown as Record<string, string | null>;
  const cta = normalizeCta(data.cta, 'Abrir app') as unknown as Record<string, unknown>;
  const platforms = normalizePlatforms(data.platforms ?? ['web']);
  const screenshots = data.screenshots ?? [];
  const badges = data.badges ?? [];

  try {
    if (data.id) {
      const existingRows = await db
        .select()
        .from(marketplaceListings)
        .where(eq(marketplaceListings.id, data.id))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
      const status = String(existing.status).toUpperCase();
      if (!['DRAFT', 'CHANGES_REQUESTED', 'IN_REVIEW'].includes(status)) {
        return NextResponse.json(
          { error: 'LISTING_LOCKED', message: 'Sólo se edita en DRAFT, CHANGES_REQUESTED o IN_REVIEW.' },
          { status: 409 },
        );
      }
      const [updated] = await db
        .update(marketplaceListings)
        .set({
          projectId: project.id,
          canonicalOrgId: String(project.organizationId),
          tenantSlug: data.tenantSlug,
          title: data.title,
          tagline: data.tagline ?? null,
          description: data.description,
          category: normalizeCategory(data.category),
          iconUrl: data.iconUrl ?? null,
          coverUrl: data.coverUrl ?? null,
          screenshots,
          platforms,
          links,
          cta,
          badges,
          featured: Boolean(data.featured),
          version: Number(existing.version) + 1,
          updatedAt: new Date(),
        })
        .where(and(eq(marketplaceListings.id, data.id), eq(marketplaceListings.status, existing.status)))
        .returning();
      if (!updated) return NextResponse.json({ error: 'CONCURRENT_MODIFICATION' }, { status: 409 });
      return NextResponse.json({ ok: true, listing: updated });
    }

    const existingSlug = await db
      .select({ id: marketplaceListings.id })
      .from(marketplaceListings)
      .where(eq(marketplaceListings.slug, data.tenantSlug))
      .limit(1);
    if (existingSlug[0]) {
      return NextResponse.json(
        { error: 'SLUG_EXISTS', message: 'Ya existe ficha para ese slug; edítala por id.' },
        { status: 409 },
      );
    }

    const [created] = await db
      .insert(marketplaceListings)
      .values({
        projectId: project.id,
        canonicalOrgId: String(project.organizationId),
        tenantSlug: data.tenantSlug,
        slug: data.tenantSlug,
        title: data.title,
        tagline: data.tagline ?? null,
        description: data.description,
        category: normalizeCategory(data.category),
        iconUrl: data.iconUrl ?? null,
        coverUrl: data.coverUrl ?? null,
        screenshots,
        platforms,
        links,
        cta,
        badges,
        featured: Boolean(data.featured),
        status: 'DRAFT',
        version: 1,
        submittedBy: curator.actor,
      })
      .returning();

    return NextResponse.json({ ok: true, listing: created }, { status: 201 });
  } catch (error) {
    console.error('[nexus/marketplace/listings] POST:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

/** PATCH — transición de curación con aprobación humana y auditoría. */
export async function PATCH(request: Request) {
  const curator = await requireCurator(request);
  if (!curator) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }
  const { id, action, note } = parsed.data;

  try {
    const rows = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, id)).limit(1);
    const existing = rows[0];
    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

    const currentStatus = String(existing.status).toUpperCase();
    const transition = canCurateTransition(currentStatus, action as CurationAction);
    if (!transition.allowed || !transition.next) {
      return NextResponse.json(
        { error: 'TRANSITION_NOT_ALLOWED', message: transition.reason ?? 'Transición inválida' },
        { status: 409 },
      );
    }

    if (action === 'PUBLISH') {
      const project = await resolveTenantProject(existing.tenantSlug);
      const check = evaluatePublishPreconditions({
        status: currentStatus,
        slug: existing.slug,
        tenantSlug: existing.tenantSlug,
        approvedBy: existing.approvedBy,
        approvedAt: existing.approvedAt,
        tenantProjectExists: Boolean(project),
        tenantProjectDeleted: Boolean(project?.isDeleted),
      });
      if (!check.ok) {
        return NextResponse.json(
          { error: 'PUBLISH_PRECONDITIONS_FAILED', reasons: check.reasons },
          { status: 409 },
        );
      }
      if (project?.isSimulationMode) {
        return NextResponse.json({ error: 'SIMULATION_TENANT_NOT_ALLOWED' }, { status: 409 });
      }
    }

    const now = new Date();
    const updateSet: Record<string, unknown> = {
      status: transition.next,
      version: Number(existing.version) + 1,
      updatedAt: now,
    };
    if (action === 'SUBMIT') updateSet.submittedBy = curator.actor;
    if (action === 'APPROVE') {
      updateSet.approvedBy = curator.actor;
      updateSet.approvedAt = now;
    }
    if (action === 'REQUEST_CHANGES' || action === 'REJECT') {
      updateSet.approvedBy = null;
      updateSet.approvedAt = null;
    }

    const [updated] = await db
      .update(marketplaceListings)
      .set(updateSet as any)
      .where(and(eq(marketplaceListings.id, id), eq(marketplaceListings.status, existing.status)))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: 'CONCURRENT_MODIFICATION' }, { status: 409 });
    }

    const ledgerStatus =
      action === 'SUBMIT'
        ? 'PROPOSED'
        : action === 'APPROVE'
          ? 'APPROVED'
          : action === 'REQUEST_CHANGES' || action === 'REJECT'
            ? 'REJECTED'
            : 'EXECUTED';
    await recordActionEvent({
      orgId: curator.orgId,
      actionType: 'marketplace.listing.transition',
      status: ledgerStatus,
      resourceScope: `marketplace_listing:${id}`,
      proposedBy: existing.submittedBy ?? curator.actor,
      proposal: {
        listingId: id,
        slug: existing.slug,
        tenantSlug: existing.tenantSlug,
        action,
        from: currentStatus,
        to: transition.next,
        note: note ?? null,
      },
      approvedBy: ['APPROVE', 'PUBLISH', 'SUSPEND', 'ARCHIVE'].includes(action) ? curator.actor : null,
      result: { status: transition.next, version: updated.version },
      correlationId: `marketplace-listing:${id}`,
    });

    return NextResponse.json({ ok: true, listing: updated });
  } catch (error) {
    console.error('[nexus/marketplace/listings] PATCH:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
