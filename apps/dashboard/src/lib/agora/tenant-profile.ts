import {
  db,
  projects,
  marketplaceListings,
  eq,
  and,
} from '@saasfly/db-core';
import { setupProgressService } from '@saasfly/shared';
import { normalizeCategory, normalizeLinks, normalizePlatforms } from '@/lib/marketplace/listings';
import {
  AGORA_ACCESS_TYPES,
  AGORA_CTA_MODES,
  AGORA_LAYOUT_TYPES,
  computeAgoraReadiness,
  tenantAgoraProfileSchema,
  type AgoraReadiness,
  type TenantAgoraProfile,
  type TenantAgoraProfileInput,
} from './tenant-profile.shared';

export * from './tenant-profile.shared';

type ProjectRow = typeof projects.$inferSelect;
type ListingRow = typeof marketplaceListings.$inferSelect;

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function listingLinks(row: ListingRow | null | undefined): Record<string, unknown> {
  const raw = row?.links;
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function profileFromRows(project: ProjectRow, listing: ListingRow | null): TenantAgoraProfileInput {
  const links = listingLinks(listing);
  const normalizedLinks = normalizeLinks(links);
  const screenshots = stringArray(listing?.screenshots);
  const platforms = normalizePlatforms(listing?.platforms ?? []);
  const ctaRaw = listing?.cta && typeof listing.cta === 'object' ? (listing.cta as Record<string, unknown>) : {};
  const ctaLabel = typeof ctaRaw.label === 'string' && ctaRaw.label.trim() ? ctaRaw.label.trim() : 'Abrir app';
  const ctaMode = typeof ctaRaw.mode === 'string' && (AGORA_CTA_MODES as readonly string[]).includes(ctaRaw.mode)
    ? (ctaRaw.mode as (typeof AGORA_CTA_MODES)[number])
    : 'OPEN_APP';
  const pageLayoutType = (AGORA_LAYOUT_TYPES as readonly string[]).includes(String(project.pageLayoutType || ''))
    ? String(project.pageLayoutType || '') as (typeof AGORA_LAYOUT_TYPES)[number]
    : '';
  const accessType = (AGORA_ACCESS_TYPES as readonly string[]).includes(String(project.accessType || ''))
    ? String(project.accessType || 'free') as (typeof AGORA_ACCESS_TYPES)[number]
    : 'free';
  const priceNum = Number(project.price ?? 0);
  const price = Number.isFinite(priceNum) && priceNum > 0 ? String(priceNum) : '';

  return {
    title: text(listing?.title || project.title),
    tagline: text(listing?.tagline ?? project.tagline),
    description: text(listing?.description || project.description),
    category: normalizeCategory(listing?.category),
    website: text(project.website || normalizedLinks.web),
    logoUrl: text(listing?.iconUrl || project.logoUrl),
    coverUrl: text(listing?.coverUrl || project.coverPhotoUrl),
    screenshots: screenshots.filter((s) => isHttpsUrl(s)),
    platforms: platforms.length > 0 ? platforms : [],
    links: {
      iosAppStore: normalizedLinks.iosAppStore || '',
      googlePlay: normalizedLinks.googlePlay || '',
      deepLink: normalizedLinks.deepLink || '',
      discord: normalizedLinks.discord || text(project.discordUrl),
      x: normalizedLinks.x || text(project.twitterUrl),
      telegram: normalizedLinks.telegram || text(project.telegramUrl),
      instagram: normalizedLinks.instagram || '',
      youtube: normalizedLinks.youtube || '',
      linkedin: normalizedLinks.linkedin || text(project.linkedinUrl),
    },
    cta: { label: ctaLabel.slice(0, 60), mode: ctaMode },
    pageLayoutType,
    accessType,
    price,
  };
}

export async function loadTenantAgoraProfile(organizationSlug: string): Promise<{
  project: ProjectRow;
  listing: ListingRow | null;
  profile: TenantAgoraProfile;
  readiness: AgoraReadiness;
}> {
  const slug = String(organizationSlug || '').trim().toLowerCase();
  const [project] = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1);
  if (!project) throw new Error('PROJECT_NOT_FOUND');
  const [listing] = await db
    .select()
    .from(marketplaceListings)
    .where(eq(marketplaceListings.projectId, project.id))
    .limit(1);

  const profileInput = profileFromRows(project, listing ?? null);

  let globalPercentage = 0;
  let globalModules: Array<{ productKey: string; title: string; status: string; progressPercentage: number }> = [];
  try {
    const summary = await setupProgressService.getEcosystemSetupState(slug);
    globalPercentage = Number(summary.overallPercentage || 0);
    globalModules = (summary.modules || []).map((m) => ({
      productKey: m.productKey,
      title: m.title,
      status: m.status,
      progressPercentage: m.progressPercentage,
    }));
  } catch (error) {
    console.warn('[agora-profile] global setup readiness unavailable:', error instanceof Error ? error.message : error);
  }

  const readiness = computeAgoraReadiness({
    project,
    listing: listing ?? null,
    profile: profileInput,
    globalPercentage,
    globalModules,
  });

  return {
    project,
    listing: listing ?? null,
    profile: {
      projectId: project.id,
      organizationId: project.organizationId,
      slug: project.slug,
      listingStatus: listing?.status ?? 'MISSING',
      featured: Boolean(listing?.featured),
      version: Number(listing?.version ?? 1),
      updatedAt: listing?.updatedAt ? new Date(listing.updatedAt).toISOString() : null,
      profile: profileInput,
    },
    readiness,
  };
}

function hostFromUrl(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export async function updateTenantAgoraProfile(
  organizationSlug: string,
  input: unknown,
): Promise<{ profile: TenantAgoraProfile; readiness: AgoraReadiness }> {
  const parsed = tenantAgoraProfileSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(`VALIDATION_ERROR: ${first?.path.join('.') || 'payload'} — ${first?.message || 'inválido'}`);
  }
  const data = parsed.data;
  const slug = String(organizationSlug || '').trim().toLowerCase();
  const [project] = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1);
  if (!project) throw new Error('PROJECT_NOT_FOUND');
  const [listing] = await db
    .select()
    .from(marketplaceListings)
    .where(and(eq(marketplaceListings.projectId, project.id)))
    .limit(1);
  if (!listing) throw new Error('LISTING_NOT_FOUND');

  const normalized = normalizeLinks(data.links);
  const allowedDomains = Array.isArray(project.allowedDomains)
    ? project.allowedDomains.filter((d): d is string => typeof d === 'string')
    : [];
  const webHost = data.website ? hostFromUrl(data.website) : null;
  const nextAllowed = webHost && !allowedDomains.some((d) => d.toLowerCase() === webHost)
    ? [...allowedDomains, webHost]
    : allowedDomains;

  const now = new Date();
  const priceValue = data.accessType === 'free' ? '0' : data.price || '0';

  await db.transaction(async (tx) => {
    await tx
      .update(projects)
      .set({
        title: data.title,
        tagline: data.tagline || null,
        description: data.description,
        website: data.website || null,
        logoUrl: data.logoUrl || null,
        coverPhotoUrl: data.coverUrl || null,
        twitterUrl: normalized.x || null,
        discordUrl: normalized.discord || null,
        telegramUrl: normalized.telegram || null,
        linkedinUrl: normalized.linkedin || null,
        pageLayoutType: data.pageLayoutType || null,
        accessType: data.accessType,
        price: priceValue,
        allowedDomains: nextAllowed,
        socials: {
          ...(project.socials && typeof project.socials === 'object' && !Array.isArray(project.socials)
            ? (project.socials as Record<string, unknown>)
            : {}),
          instagram: normalized.instagram || null,
          youtube: normalized.youtube || null,
        },
        updatedAt: now,
      })
      .where(eq(projects.id, project.id));

    await tx
      .update(marketplaceListings)
      .set({
        title: data.title,
        tagline: data.tagline || null,
        description: data.description,
        category: data.category,
        iconUrl: data.logoUrl || null,
        coverUrl: data.coverUrl || null,
        screenshots: data.screenshots,
        platforms: data.platforms,
        links: {
          iosAppStore: normalized.iosAppStore || null,
          googlePlay: normalized.googlePlay || null,
          web: data.website || null,
          deepLink: normalized.deepLink || null,
          discord: normalized.discord || null,
          x: normalized.x || null,
          telegram: normalized.telegram || null,
          instagram: normalized.instagram || null,
          youtube: normalized.youtube || null,
          linkedin: normalized.linkedin || null,
        },
        cta: { label: data.cta.label, mode: data.cta.mode },
        version: Number(listing.version || 1) + 1,
        updatedAt: now,
      })
      .where(eq(marketplaceListings.id, listing.id));
  });

  return loadTenantAgoraProfile(slug).then(({ profile, readiness }) => ({ profile, readiness }));
}
