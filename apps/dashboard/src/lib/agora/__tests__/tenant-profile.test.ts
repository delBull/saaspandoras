import { describe, expect, it } from 'vitest';
import {
  computeAgoraReadiness,
  tenantAgoraProfileSchema,
} from '../tenant-profile.shared';
import { profileFromRows } from '../tenant-profile';

const project = {
  id: 190,
  organizationId: 'org-1',
  slug: 'forge-os',
  title: 'Forge OS',
  tagline: 'Sistema de entrenamiento',
  description: 'Sistema operativo de entrenamiento híbrido.',
  website: 'https://forgeos.fitness',
  logoUrl: 'https://forgeos.fitness/icon.png',
  coverPhotoUrl: 'https://forgeos.fitness/cover.png',
  twitterUrl: null,
  discordUrl: 'https://discord.gg/mAhnd7pXZW',
  telegramUrl: null,
  linkedinUrl: null,
  pageLayoutType: 'access',
  accessType: 'license',
  price: '19.00',
  socials: null,
  allowedDomains: ['forgeos.fitness'],
} as any;

const listing = {
  id: 'l1',
  projectId: 190,
  tenantSlug: 'forge-os',
  slug: 'forge-os',
  title: 'Forge OS',
  tagline: 'Sistema de entrenamiento',
  description: 'Sistema operativo de entrenamiento híbrido para atletas, coaches y boxes.',
  category: 'FITNESS',
  iconUrl: 'https://forgeos.fitness/icon.png',
  coverUrl: 'https://forgeos.fitness/cover.png',
  screenshots: ['https://forgeos.fitness/shot-1.png'],
  platforms: ['ios', 'web'],
  links: {
    web: 'https://forgeos.fitness',
    discord: 'https://discord.gg/mAhnd7pXZW',
    x: 'https://x.com/forgeos',
  },
  cta: { label: 'Abrir app', mode: 'OPEN_APP' },
  badges: [],
  featured: false,
  status: 'PUBLISHED',
  version: 3,
  updatedAt: new Date('2027-01-02T00:00:00Z'),
} as any;

const validProfile = {
  title: 'Forge OS',
  tagline: 'Entrena con sistema',
  description: 'Sistema operativo de entrenamiento híbrido para atletas, coaches y boxes que quieren programar, ejecutar y medir su progreso sin tres apps distintas.',
  category: 'FITNESS' as const,
  website: 'https://forgeos.fitness',
  logoUrl: 'https://forgeos.fitness/icon.png',
  coverUrl: 'https://forgeos.fitness/cover.png',
  screenshots: ['https://forgeos.fitness/shot-1.png'],
  platforms: ['ios', 'web'] as const,
  links: {
    iosAppStore: '',
    googlePlay: '',
    deepLink: '',
    discord: 'https://discord.gg/mAhnd7pXZW',
    x: 'https://x.com/forgeos',
    telegram: '',
    instagram: '',
    youtube: '',
    linkedin: '',
  },
  cta: { label: 'Abrir app', mode: 'OPEN_APP' as const },
  pageLayoutType: 'access' as const,
  accessType: 'license' as const,
  price: '19',
};

describe('Agora tenant profile', () => {
  it('valida URLs https, dominios sociales y payload', () => {
    expect(tenantAgoraProfileSchema.safeParse(validProfile).success).toBe(true);
    expect(tenantAgoraProfileSchema.safeParse({ ...validProfile, website: 'http://inseguro.com' }).success).toBe(false);
    expect(
      tenantAgoraProfileSchema.safeParse({
        ...validProfile,
        links: { ...validProfile.links, x: 'https://evil.example/forgeos' },
      }).success,
    ).toBe(false);
    expect(
      tenantAgoraProfileSchema.safeParse({
        ...validProfile,
        description: 'muy corto',
      }).success,
    ).toBe(false);
  });

  it('extrae el perfil de DB con links sociales y fallback a project', () => {
    const profile = profileFromRows(project, listing);
    expect(profile.title).toBe('Forge OS');
    expect(profile.links.discord).toBe('https://discord.gg/mAhnd7pXZW');
    expect(profile.links.x).toBe('https://x.com/forgeos');
    expect(profile.website).toBe('https://forgeos.fitness');
    expect(profile.price).toBe('19');
  });

  it('calcula readiness Agora y combinado con readiness global', () => {
    const input = {
      ...validProfile,
      platforms: [...validProfile.platforms],
    };
    const complete = computeAgoraReadiness({
      project,
      listing,
      profile: input as any,
      globalPercentage: 100,
    });
    expect(complete.agoraPercentage).toBe(100);
    expect(complete.combinedPercentage).toBe(100);
    expect(complete.isReady).toBe(true);

    const teaser = computeAgoraReadiness({
      project,
      listing,
      profile: {
        ...input,
        description: 'Descripción suficientemente larga para pasar el mínimo de readiness del perfil público de Agora.',
        website: '',
        screenshots: [],
        links: { ...input.links, discord: '', x: '', iosAppStore: '', googlePlay: '', deepLink: '' },
        cta: { label: 'Próximamente', mode: 'REQUEST_ACCESS' },
        pageLayoutType: '',
      } as any,
      globalPercentage: 0,
    });
    expect(teaser.agoraPercentage).toBeLessThan(50);
    expect(teaser.combinedPercentage).toBe(Math.round(teaser.agoraPercentage * 0.8));
    expect(teaser.isReady).toBe(false);
    expect(teaser.items.find((i) => i.id === 'community')?.completed).toBe(false);
    expect(teaser.items.find((i) => i.id === 'offer')?.completed).toBe(false);
  });

  it('el readiness global pesa 20% y se muestra separado', () => {
    const input = { ...validProfile, platforms: [...validProfile.platforms] } as any;
    const r = computeAgoraReadiness({ project, listing, profile: input, globalPercentage: 50 });
    expect(r.agoraPercentage).toBe(100);
    expect(r.globalPercentage).toBe(50);
    expect(r.combinedPercentage).toBe(90);
    expect(r.isReady).toBe(true);
  });
});
