import { resolveIpfsUrl } from '@saasfly/shared';
import type {
  CatalogVertical,
  MarketplaceCategory,
  MarketplaceListingCta,
  MarketplaceListingDto,
  MarketplaceListingLinks,
  MarketplacePlatform,
} from '@saasfly/shared';

const CATEGORIES: readonly MarketplaceCategory[] = [
  'RWA_REAL_ESTATE',
  'FITNESS',
  'LIFESTYLE_REWARDS',
  'ANIMAL_RESCUE_FAUNA',
  'SAAS_SOFTWARE',
  'GROWTH_SERVICES',
  'OTHER',
];

const PLATFORMS: readonly MarketplacePlatform[] = ['ios', 'android', 'web', 'telegram'];
const CTA_MODES: readonly MarketplaceListingCta['mode'][] = [
  'OPEN_APP',
  'INSTALL',
  'VIEW_PROJECT',
  'REQUEST_ACCESS',
  'CONTACT',
];

const LINK_HOST_ALLOWLIST = [
  'apps.apple.com',
  'play.google.com',
  'testflight.apple.com',
  'snarai.aztecaz.xyz',
];

/** Slugs reservados/privados/demo/test/sandbox que nunca deben publicarse. */
export function isReservedOrTestSlug(value: unknown): boolean {
  const slug = String(value ?? '').trim().toLowerCase();
  if (!slug) return true;
  if (slug === 'pandoras') return true;
  return /(^|[-_.])(demo|test|sandbox|staging)([-_.]|$)/i.test(slug);
}

/**
 * Defensa en profundidad: aunque una fila quede PUBLISHED por error, nunca se
 * publican el tenant privado de Pandora's ni demos/tests/sandbox.
 */
export function isPublicListing(row: {
  status?: string | null;
  slug?: string | null;
  tenantSlug?: string | null;
}): boolean {
  if (String(row.status ?? '').toUpperCase() !== 'PUBLISHED') return false;
  if (isReservedOrTestSlug(row.slug)) return false;
  if (isReservedOrTestSlug(row.tenantSlug)) return false;
  return true;
}

export function normalizeCategory(value: unknown): MarketplaceCategory {
  const raw = String(value ?? '').trim().toUpperCase() as MarketplaceCategory;
  return CATEGORIES.includes(raw) ? raw : 'OTHER';
}

export function categoryToCatalogVertical(category: MarketplaceCategory): CatalogVertical {
  switch (category) {
    case 'RWA_REAL_ESTATE':
      return 'RWA_REAL_ESTATE';
    case 'FITNESS':
    case 'LIFESTYLE_REWARDS':
    case 'ANIMAL_RESCUE_FAUNA':
      return 'SPECIALTY_GOODS';
    case 'SAAS_SOFTWARE':
      return 'SAAS_SOFTWARE';
    case 'GROWTH_SERVICES':
      return 'GROWTH_SERVICES';
    default:
      return 'OTHER';
  }
}

export function normalizePlatforms(value: unknown): MarketplacePlatform[] {
  if (!Array.isArray(value)) return [];
  const set = new Set<MarketplacePlatform>();
  for (const item of value) {
    const p = String(item ?? '').trim().toLowerCase() as MarketplacePlatform;
    if (PLATFORMS.includes(p)) set.add(p);
  }
  return Array.from(set);
}

function safeHttpsUrl(value: unknown, allowArbitraryHost: boolean): string | null {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (allowArbitraryHost) return parsed.toString();
    const allowed = LINK_HOST_ALLOWLIST.some((domain) => host === domain || host.endsWith(`.${domain}`));
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const DEEP_LINK_RE = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

const SOCIAL_HOSTS = {
  discord: ['discord.gg', 'discord.com'],
  x: ['x.com', 'twitter.com'],
  telegram: ['t.me', 'telegram.me', 'telegram.dog'],
  instagram: ['instagram.com'],
  youtube: ['youtube.com', 'youtu.be'],
  linkedin: ['linkedin.com'],
} as const;

function safeSocialUrl(value: unknown, hosts: readonly string[]): string | null {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = hosts.some((domain) => host === domain || host.endsWith(`.${domain}`));
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function normalizeLinks(value: unknown): MarketplaceListingLinks {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const deep = typeof raw.deepLink === 'string' ? raw.deepLink.trim() : '';
  return {
    iosAppStore: safeHttpsUrl(raw.iosAppStore, false),
    googlePlay: safeHttpsUrl(raw.googlePlay, false),
    // `web` se valida además contra allowedDomains del proyecto en el catálogo.
    web: safeHttpsUrl(raw.web, true),
    deepLink: DEEP_LINK_RE.test(deep) ? deep : null,
    discord: safeSocialUrl(raw.discord, SOCIAL_HOSTS.discord),
    x: safeSocialUrl(raw.x, SOCIAL_HOSTS.x),
    telegram: safeSocialUrl(raw.telegram, SOCIAL_HOSTS.telegram),
    instagram: safeSocialUrl(raw.instagram, SOCIAL_HOSTS.instagram),
    youtube: safeSocialUrl(raw.youtube, SOCIAL_HOSTS.youtube),
    linkedin: safeSocialUrl(raw.linkedin, SOCIAL_HOSTS.linkedin),
  };
}

export function normalizeCta(value: unknown, fallbackLabel = 'Abrir app'): MarketplaceListingCta {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 60) : fallbackLabel;
  const modeRaw = String(raw.mode ?? '').trim().toUpperCase() as MarketplaceListingCta['mode'];
  const mode = CTA_MODES.includes(modeRaw) ? modeRaw : 'OPEN_APP';
  return { label, mode };
}

export interface MarketplaceListingRow {
  id: string;
  slug: string;
  tenantSlug: string;
  title: string;
  tagline: string | null;
  description: string;
  category: string;
  iconUrl: string | null;
  coverUrl: string | null;
  screenshots: unknown;
  platforms: unknown;
  links: unknown;
  cta: unknown;
  badges: unknown;
  featured: boolean;
  status: string;
  version: number;
  updatedAt: Date | string;
}

export function toMarketplaceListingDto(row: MarketplaceListingRow): MarketplaceListingDto {
  const category = normalizeCategory(row.category);
  const icons = Array.isArray(row.screenshots)
    ? row.screenshots.filter((s): s is string => typeof s === 'string' && /^https:\/\//i.test(s))
    : [];
  const badges = Array.isArray(row.badges)
    ? row.badges.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
    : [];
  return {
    id: String(row.id),
    slug: row.slug,
    tenantSlug: row.tenantSlug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    category,
    iconUrl: resolveIpfsUrl(row.iconUrl),
    coverUrl: resolveIpfsUrl(row.coverUrl),
    screenshots: icons
      .map((s) => resolveIpfsUrl(s))
      .filter((s): s is string => Boolean(s)),
    platforms: normalizePlatforms(row.platforms),
    links: normalizeLinks(row.links),
    cta: normalizeCta(row.cta),
    badges,
    featured: Boolean(row.featured),
    status: 'published',
    version: Number(row.version) || 1,
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : new Date(String(row.updatedAt)).toISOString(),
  };
}
