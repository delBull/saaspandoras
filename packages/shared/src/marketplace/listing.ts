/**
 * Agora Marketplace — contrato público v1.
 * Compartido por web (app.pandoras.finance), Telegram Mini App y app nativa.
 * No expone tablas privadas del tenant ni datos internos.
 */

export type MarketplaceCategory =
  | 'RWA_REAL_ESTATE'
  | 'FITNESS'
  | 'LIFESTYLE_REWARDS'
  | 'ANIMAL_RESCUE_FAUNA'
  | 'SAAS_SOFTWARE'
  | 'GROWTH_SERVICES'
  | 'OTHER';

export type MarketplacePlatform = 'ios' | 'android' | 'web' | 'telegram';

export type MarketplaceListingStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export interface MarketplaceListingLinks {
  iosAppStore?: string | null;
  googlePlay?: string | null;
  web?: string | null;
  deepLink?: string | null;
  /** Comunidad y discusiones (Discord del tenant/Pandora's). */
  discord?: string | null;
  /** Redes sociales verificadas por el tenant. */
  x?: string | null;
  telegram?: string | null;
  instagram?: string | null;
  youtube?: string | null;
  linkedin?: string | null;
}

export interface MarketplaceListingCta {
  label: string;
  mode: 'OPEN_APP' | 'INSTALL' | 'VIEW_PROJECT' | 'REQUEST_ACCESS' | 'CONTACT';
}

export interface MarketplaceListingDto {
  id: string;
  slug: string;
  tenantSlug: string;
  title: string;
  tagline: string | null;
  description: string;
  category: MarketplaceCategory;
  iconUrl: string | null;
  coverUrl: string | null;
  screenshots: string[];
  platforms: MarketplacePlatform[];
  links: MarketplaceListingLinks;
  cta: MarketplaceListingCta;
  badges: string[];
  featured: boolean;
  status: 'published';
  version: number;
  updatedAt: string;
}

export interface MarketplaceListingsResponseDto {
  success: boolean;
  timestamp: string;
  total: number;
  items: MarketplaceListingDto[];
}

export const MARKETPLACE_CATEGORY_LABELS: Record<MarketplaceCategory, { es: string; en: string }> = {
  RWA_REAL_ESTATE: { es: 'Activos reales · RWA', en: 'Real-world assets' },
  FITNESS: { es: 'Fitness', en: 'Fitness' },
  LIFESTYLE_REWARDS: { es: 'Lifestyle & Rewards', en: 'Lifestyle & Rewards' },
  ANIMAL_RESCUE_FAUNA: { es: 'Rescate animal y fauna', en: 'Animal rescue & fauna' },
  SAAS_SOFTWARE: { es: 'Software / SaaS', en: 'Software / SaaS' },
  GROWTH_SERVICES: { es: 'Growth', en: 'Growth' },
  OTHER: { es: 'Otros', en: 'Other' },
};
