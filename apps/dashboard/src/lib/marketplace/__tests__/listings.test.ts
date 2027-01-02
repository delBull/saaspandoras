import { describe, expect, it } from 'vitest';
import {
  categoryToCatalogVertical,
  isPublicListing,
  normalizeCategory,
  normalizeCta,
  normalizeLinks,
  normalizePlatforms,
  toMarketplaceListingDto,
} from '../listings';

describe('Agora marketplace listings · contrato público', () => {
  it('sólo publica listings PUBLISHED que no sean privados/demo/test', () => {
    expect(isPublicListing({ status: 'PUBLISHED', slug: 'snarai', tenantSlug: 'snarai' })).toBe(true);
    expect(isPublicListing({ status: 'DRAFT', slug: 'snarai', tenantSlug: 'snarai' })).toBe(false);
    expect(isPublicListing({ status: 'PUBLISHED', slug: 'pandoras', tenantSlug: 'pandoras' })).toBe(false);
    expect(isPublicListing({ status: 'PUBLISHED', slug: 'demo-celeste', tenantSlug: 'demo-celeste' })).toBe(false);
    expect(isPublicListing({ status: 'PUBLISHED', slug: 'workspace-oscar-test-com', tenantSlug: 'workspace-oscar-test-com' })).toBe(false);
  });

  it('normaliza categorías y verticales (S\'Narai, Forge, Rabbitty, ARK)', () => {
    expect(normalizeCategory('fitness')).toBe('FITNESS');
    expect(normalizeCategory('lifestyle_rewards')).toBe('LIFESTYLE_REWARDS');
    expect(normalizeCategory('animal_rescue_fauna')).toBe('ANIMAL_RESCUE_FAUNA');
    expect(normalizeCategory('inventada')).toBe('OTHER');
    expect(categoryToCatalogVertical('RWA_REAL_ESTATE')).toBe('RWA_REAL_ESTATE');
    expect(categoryToCatalogVertical('FITNESS')).toBe('SPECIALTY_GOODS');
  });

  it('sanitiza links (https/App Store/Play/deep link) y plataformas', () => {
    const links = normalizeLinks({
      iosAppStore: 'https://apps.apple.com/app/id123',
      googlePlay: 'https://play.google.com/store/apps/details?id=x',
      web: 'javascript:alert(1)',
      deepLink: 'agora://listing/snarai',
    });
    expect(links.iosAppStore).toBe('https://apps.apple.com/app/id123');
    expect(links.googlePlay).toContain('play.google.com');
    expect(links.web).toBeNull();
    expect(links.deepLink).toBe('agora://listing/snarai');
    const socials = normalizeLinks({
      discord: 'https://discord.gg/mAhnd7pXZW',
      x: 'https://x.com/snarai',
      telegram: 'https://t.me/snarai',
      instagram: 'https://instagram.com/snarai',
      youtube: 'https://www.youtube.com/@snarai',
      linkedin: 'https://www.linkedin.com/company/snarai',
    });
    expect(socials.discord).toBe('https://discord.gg/mAhnd7pXZW');
    expect(socials.x).toBe('https://x.com/snarai');
    expect(socials.telegram).toBe('https://t.me/snarai');
    expect(socials.instagram).toBe('https://instagram.com/snarai');
    expect(socials.youtube).toContain('youtube.com');
    expect(socials.linkedin).toContain('linkedin.com');
    const badSocials = normalizeLinks({
      discord: 'https://evil.example/discord',
      x: 'http://x.com/insecure',
      telegram: 'javascript:alert(1)',
    });
    expect(badSocials.discord).toBeNull();
    expect(badSocials.x).toBeNull();
    expect(badSocials.telegram).toBeNull();
    expect(normalizePlatforms(['ios', 'web', 'inventada'])).toEqual(['ios', 'web']);
    expect(normalizeCta({ label: 'Abrir', mode: 'INSTALL' })).toEqual({ label: 'Abrir', mode: 'INSTALL' });
    expect(normalizeCta({ label: '', mode: 'NOPE' })).toEqual({ label: 'Abrir app', mode: 'OPEN_APP' });
  });

  it('DTO público no expone campos privados del tenant', () => {
    const dto = toMarketplaceListingDto({
      id: 'l1', slug: 'snarai', tenantSlug: 'snarai', title: "S'Narai", tagline: 'x', description: 'y',
      category: 'RWA_REAL_ESTATE', iconUrl: null, coverUrl: null, screenshots: [], platforms: ['web'],
      links: { web: 'https://snarai.aztecaz.xyz' }, cta: { label: 'Visitar Portal', mode: 'OPEN_APP' },
      badges: ['TENANT_AUTHENTICATED'], featured: false, status: 'PUBLISHED', version: 1,
      updatedAt: new Date('2026-12-31T00:00:00Z'),
    });
    expect(dto.status).toBe('published');
    expect(dto.tenantSlug).toBe('snarai');
    expect((dto as any).applicantWalletAddress).toBeUndefined();
    expect((dto as any).legalConfig).toBeUndefined();
  });
});
