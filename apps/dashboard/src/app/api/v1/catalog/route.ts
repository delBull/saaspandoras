import { NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { eq, and, inArray, desc } from "@saasfly/db-core";
import { projects, marketplaceListings } from "@saasfly/db-core";
import {
  categoryToCatalogVertical,
  isPublicListing,
  normalizeCategory,
  normalizeCta,
  normalizeLinks,
} from "@/lib/marketplace/listings";
import type { 
  CatalogItemDto, 
  CatalogResponseDto, 
  CatalogVertical, 
  CatalogProductNature, 
  CatalogIntegrationMode, 
  CatalogVerificationFlag 
} from "@saasfly/shared";

export const dynamic = 'force-dynamic';

/**
 * Sanitizes and validates external URL against allowed domains strictly (fail-closed).
 */
function resolveSafeTargetUrl(rawUrl: string | null | undefined, allowedDomains: unknown): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;

    // Fail-closed: Must belong to explicitly authorized allowedDomains
    if (!Array.isArray(allowedDomains) || allowedDomains.length === 0) {
      return null;
    }

    const isAllowed = allowedDomains.some((domain) => {
      if (typeof domain !== 'string') return false;
      const parts = domain.toLowerCase().replace(/^https?:\/\//, '').split('/');
      const cleanDomain = (parts[0] || '').trim();
      if (!cleanDomain) return false;
      const host = parsed.hostname.toLowerCase();
      return host === cleanDomain || host.endsWith('.' + cleanDomain);
    });

    return isAllowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Maps DB business category to CatalogVertical.
 */
function resolveVertical(businessCategory: string | null | undefined): CatalogVertical {
  switch (businessCategory?.toLowerCase()) {
    case 'real_estate':
      return 'RWA_REAL_ESTATE';
    case 'saas':
    case 'tech':
      return 'SAAS_SOFTWARE';
    case 'services':
    case 'consulting':
    case 'agency':
      return 'GROWTH_SERVICES';
    case 'retail':
    case 'ecommerce':
      return 'SPECIALTY_GOODS';
    case 'dao':
    case 'community':
      return 'COMMUNITY_MEMBERSHIP';
    case 'infrastructure':
      return 'INFRASTRUCTURE';
    default:
      return 'OTHER';
  }
}

/**
 * Deterministically resolves product nature from pageLayoutType, tokenType, or category.
 */
function resolveProductNature(
  pageLayoutType: string | null | undefined,
  tokenType: string | null | undefined,
  vertical: CatalogVertical
): CatalogProductNature {
  if (pageLayoutType === 'membership') return 'MEMBERSHIP_PASS';
  if (pageLayoutType === 'access') return 'ACCESS_LICENSE';
  if (tokenType === 'fractional' || vertical === 'RWA_REAL_ESTATE') return 'FRACTIONAL_RIGHT';
  if (vertical === 'GROWTH_SERVICES') return 'B2B_SERVICE';
  if (vertical === 'SPECIALTY_GOODS') return 'PRODUCT_OFFER';
  if (tokenType === 'erc20' || tokenType === 'utility') return 'UTILITY_TOKEN';
  return 'ACCESS_LICENSE';
}

/**
 * Resolves integration mode and call to action safely.
 */
function resolveIntegration(
  p: typeof projects.$inferSelect,
  productNature: CatalogProductNature
): { mode: CatalogIntegrationMode; targetUrl: string | null; ctaLabel: string; requiresAuth: boolean } {
  const allowed = Array.isArray(p.allowedDomains) ? p.allowedDomains : [];
  const safeWebsite = resolveSafeTargetUrl(p.website, allowed);

  // If project has external allowed domain / website and is a white-label partner
  if (safeWebsite && (allowed.length > 0 || p.slug === 'snarai')) {
    return {
      mode: 'EXTERNAL_PORTAL',
      targetUrl: safeWebsite,
      ctaLabel: 'Visitar Portal',
      requiresAuth: false,
    };
  }

  // If on-chain contract is deployed and ready for direct checkout
  if (p.contractAddress && (p.deploymentStatus === 'deployed' || p.status === 'live')) {
    return {
      mode: 'DIRECT_CHECKOUT',
      targetUrl: `/project/${p.slug}`,
      ctaLabel: productNature === 'FRACTIONAL_RIGHT' ? 'Ver Oportunidad' : 'Adquirir',
      requiresAuth: true,
    };
  }

  // If B2B / growth service or no direct on-chain contract, route to contact/concierge
  if (productNature === 'B2B_SERVICE' || !p.contractAddress) {
    return {
      mode: 'CONTACT_REQUIRED',
      targetUrl: null,
      ctaLabel: 'Contactar',
      requiresAuth: false,
    };
  }

  return {
    mode: 'INFORMATION_ONLY',
    targetUrl: `/project/${p.slug}`,
    ctaLabel: 'Ver Detalles',
    requiresAuth: false,
  };
}

/**
 * Evaluates verification flags honestly without conflating tenant identity with product claims.
 */
function resolveVerificationFlags(p: typeof projects.$inferSelect): CatalogVerificationFlag[] {
  const flags: CatalogVerificationFlag[] = [];

  // Tenant is considered authenticated if status is live/approved with a confirmed organizationId
  if (p.organizationId && (p.status === 'live' || p.status === 'approved' || p.status === 'completed')) {
    flags.push('TENANT_AUTHENTICATED');
  }

  // Legal structure reviewed ONLY if legalConfig has certified status or a verified IPFS CID template
  if (p.legalConfig && typeof p.legalConfig === 'object') {
    const cfg = p.legalConfig as Record<string, unknown>;
    const hasCertifiedStatus = cfg.status === 'certified' || cfg.legalStatus === 'reviewed';
    const hasVerifiedTemplate = typeof cfg.templateCid === 'string' && cfg.templateCid.startsWith('bafk');
    if (hasCertifiedStatus || hasVerifiedTemplate) {
      flags.push('LEGAL_STRUCTURE_REVIEWED');
    }
  }

  // Cryptographically sealed only if deployment is deployed with contractAddress and chainId
  if (p.deploymentStatus === 'deployed' && p.contractAddress && p.chainId) {
    flags.push('CRYPTOGRAPHICALLY_SEALED');
  }

  // Hermes Concierge enabled if tenant runtime config is active
  if (p.tenantRuntimeConfig && typeof p.tenantRuntimeConfig === 'object') {
    flags.push('HERMES_CONCIERGE_ENABLED');
  }

  return flags;
}

/**
 * Resolves pricing faithfully without fabricating yields or false totals.
 */
function resolvePricing(p: typeof projects.$inferSelect): {
  amount: number | null;
  currency: string;
  formatted: string;
  isCustomQuote?: boolean;
} {
  if (p.price && Number(p.price) > 0) {
    const num = Number(p.price);
    return {
      amount: num,
      currency: 'USD',
      formatted: `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`,
    };
  }

  if (p.tokenPriceUsd && Number(p.tokenPriceUsd) > 0) {
    const num = Number(p.tokenPriceUsd);
    return {
      amount: num,
      currency: 'USD',
      formatted: `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} USD`,
    };
  }

  if (p.accessType === 'free') {
    return {
      amount: 0,
      currency: 'USD',
      formatted: 'Gratuito',
    };
  }

  return {
    amount: null,
    currency: 'USD',
    formatted: 'Cotización / Consulta',
    isCustomQuote: true,
  };
}

export async function GET() {
  try {
    // 1. Fuente única del marketplace: sólo listings curados en PUBLISHED.
    //    Ya NO se leen `projects` directo (evita demos/tests/pandoras privados).
    const listingRows = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.status, 'PUBLISHED'))
      .orderBy(desc(marketplaceListings.featured), desc(marketplaceListings.updatedAt));
    const publicListings = listingRows.filter((row) => isPublicListing(row));

    if (publicListings.length === 0) {
      const empty: CatalogResponseDto = {
        success: true,
        timestamp: new Date().toISOString(),
        total: 0,
        items: [],
      };
      return NextResponse.json(empty, {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const projectIds = Array.from(
      new Set(publicListings.map((listing) => listing.projectId).filter((id): id is number => typeof id === 'number')),
    );
    const projectRows = projectIds.length
      ? await db
          .select()
          .from(projects)
          .where(and(eq(projects.isDeleted, false), inArray(projects.id, projectIds)))
      : [];
    const projectsById = new Map(projectRows.map((p) => [p.id, p]));

    // 2. Mapear listing + proyecto real a CatalogItemDto (sin fabricar nada).
    const items: CatalogItemDto[] = [];
    const knownFlags: CatalogVerificationFlag[] = [
      'TENANT_AUTHENTICATED',
      'LEGAL_STRUCTURE_REVIEWED',
      'CRYPTOGRAPHICALLY_SEALED',
      'HERMES_CONCIERGE_ENABLED',
    ];

    for (const listing of publicListings) {
      const p = listing.projectId != null ? projectsById.get(listing.projectId) : undefined;
      if (!p) continue; // proyecto inexistente/borrado: no se inventa ficha

      const category = normalizeCategory(listing.category);
      const vertical =
        category !== 'OTHER' ? categoryToCatalogVertical(category) : resolveVertical(p.businessCategory);
      const productNature = resolveProductNature(p.pageLayoutType, p.tokenType, vertical);
      const links = normalizeLinks((listing as any).links);
      const cta = normalizeCta((listing as any).cta, productNature === 'FRACTIONAL_RIGHT' ? 'Ver Oportunidad' : 'Abrir app');

      // Fichas "Próximamente" se muestran como teaser en el marketplace, pero
      // NO se listan como ofertas disponibles hasta liberar acceso/membresía.
      if (cta.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(cta.label)) {
        continue;
      }

      const allowed = Array.isArray(p.allowedDomains) ? p.allowedDomains : [];
      const safeWeb = links.web
        ? resolveSafeTargetUrl(links.web, [...allowed, 'apps.apple.com', 'play.google.com'])
        : null;
      const externalUrl = links.iosAppStore || links.googlePlay || safeWeb || null;
      const integration = externalUrl
        ? {
            mode: 'EXTERNAL_PORTAL' as CatalogIntegrationMode,
            targetUrl: externalUrl,
            ctaLabel: cta.label,
            requiresAuth: false,
          }
        : resolveIntegration(p, productNature);

      const projectFlags = resolveVerificationFlags(p);
      const curatedBadges = Array.isArray((listing as any).badges)
        ? ((listing as any).badges as unknown[]).filter(
            (b): b is CatalogVerificationFlag =>
              typeof b === 'string' && (knownFlags as string[]).includes(b),
          )
        : [];
      const verificationFlags = Array.from(new Set([...projectFlags, ...curatedBadges]));
      const pricing = resolvePricing(p);

      const legalCfg = (p.legalConfig && typeof p.legalConfig === 'object')
        ? (p.legalConfig as Record<string, unknown>)
        : {};
      const agreementTemplateCid = typeof legalCfg.templateCid === 'string' ? legalCfg.templateCid : null;

      items.push({
        id: `catalog-${listing.slug}`,
        slug: listing.slug,
        title: listing.title || p.title,
        tagline: listing.tagline ?? p.tagline ?? null,
        description: listing.description || p.description,
        imageUrl: listing.coverUrl || p.coverPhotoUrl || p.imageUrl || null,
        logoUrl: listing.iconUrl || p.logoUrl || null,

        canonicalOrgId: p.organizationId,
        tenantSlug: listing.tenantSlug || p.slug,
        tenantName: p.title,

        vertical,
        productNature,
        pricing,
        integration,
        verificationFlags,
        evidence: {
          agreementTemplateCid,
          contractAddress: p.contractAddress || null,
          chainId: p.chainId || null,
          whitepaperUrl: p.whitepaperUrl || null,
        },
        featured: Boolean(listing.featured),
        status: 'live',
      });
    }

    const response: CatalogResponseDto = {
      success: true,
      timestamp: new Date().toISOString(),
      total: items.length,
      items,
    };

    return NextResponse.json(response, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch (error) {
    console.error('[Catalog API] Fail-closed error querying projects:', error);

    // Strict compliance with Frozen Contract FC-011 and Condition 1:
    // Fail-closed with controlled error status 503, NEVER invent mock/fallback projects.
    return NextResponse.json(
      {
        success: false,
        error: 'SERVICE_UNAVAILABLE',
        message: 'No fue posible consultar el catálogo en este momento. Intente más tarde.',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
