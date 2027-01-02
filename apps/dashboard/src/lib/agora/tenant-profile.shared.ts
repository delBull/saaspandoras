import { z } from 'zod';

export const AGORA_CATEGORIES = [
  'RWA_REAL_ESTATE',
  'FITNESS',
  'LIFESTYLE_REWARDS',
  'ANIMAL_RESCUE_FAUNA',
  'SAAS_SOFTWARE',
  'GROWTH_SERVICES',
  'OTHER',
] as const;

export const AGORA_PLATFORMS = ['ios', 'android', 'web', 'telegram'] as const;
export const AGORA_CTA_MODES = ['OPEN_APP', 'INSTALL', 'VIEW_PROJECT', 'REQUEST_ACCESS', 'CONTACT'] as const;
export const AGORA_LAYOUT_TYPES = ['', 'access', 'membership'] as const;
export const AGORA_ACCESS_TYPES = ['free', 'license', 'gated', 'premium'] as const;

const SOCIAL_HOSTS = {
  discord: ['discord.gg', 'discord.com'],
  x: ['x.com', 'twitter.com'],
  telegram: ['t.me', 'telegram.me', 'telegram.dog'],
  instagram: ['instagram.com'],
  youtube: ['youtube.com', 'youtu.be'],
  linkedin: ['linkedin.com'],
} as const;

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

function socialUrlSchema(hosts: readonly string[]) {
  return z
    .string()
    .trim()
    .max(512)
    .refine(
      (value) => {
        if (!value) return true;
        if (!isHttpsUrl(value)) return false;
        const host = new URL(value).hostname.toLowerCase();
        return hosts.some((domain) => host === domain || host.endsWith(`.${domain}`));
      },
      { message: 'URL social inválida: debe ser https del dominio oficial.' },
    );
}

const optionalHttps = z
  .string()
  .trim()
  .max(512)
  .refine((value) => !value || isHttpsUrl(value), { message: 'URL inválida: usa https://' });

export const tenantAgoraProfileSchema = z.object({
  title: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(140),
  description: z.string().trim().min(40).max(4000),
  category: z.enum(AGORA_CATEGORIES),
  website: optionalHttps,
  logoUrl: optionalHttps,
  coverUrl: optionalHttps,
  screenshots: z.array(z.string().trim().refine((v) => isHttpsUrl(v), 'Captura inválida')).max(8),
  platforms: z.array(z.enum(AGORA_PLATFORMS)),
  links: z.object({
    iosAppStore: optionalHttps,
    googlePlay: optionalHttps,
    deepLink: z.string().trim().max(512).refine((v) => !v || /^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(v), 'Deep link inválido'),
    discord: socialUrlSchema(SOCIAL_HOSTS.discord),
    x: socialUrlSchema(SOCIAL_HOSTS.x),
    telegram: socialUrlSchema(SOCIAL_HOSTS.telegram),
    instagram: socialUrlSchema(SOCIAL_HOSTS.instagram),
    youtube: socialUrlSchema(SOCIAL_HOSTS.youtube),
    linkedin: socialUrlSchema(SOCIAL_HOSTS.linkedin),
  }),
  cta: z.object({
    label: z.string().trim().min(2).max(60),
    mode: z.enum(AGORA_CTA_MODES),
  }),
  pageLayoutType: z.enum(AGORA_LAYOUT_TYPES),
  accessType: z.enum(AGORA_ACCESS_TYPES),
  price: z.string().trim().regex(/^\d*(\.\d{0,2})?$/, 'Precio inválido').max(18),
});

export type TenantAgoraProfileInput = z.infer<typeof tenantAgoraProfileSchema>;

export interface AgoraReadinessItem {
  id: string;
  labelEs: string;
  labelEn: string;
  descriptionEs: string;
  descriptionEn: string;
  completed: boolean;
  weight: number;
  actionHint: string;
}

export interface AgoraReadiness {
  agoraPercentage: number;
  globalPercentage: number;
  combinedPercentage: number;
  isReady: boolean;
  items: AgoraReadinessItem[];
  globalModules: Array<{ productKey: string; title: string; status: string; progressPercentage: number }>;
}

export interface TenantAgoraProfile {
  projectId: number;
  organizationId: string;
  slug: string;
  listingStatus: string;
  featured: boolean;
  version: number;
  updatedAt: string | null;
  profile: TenantAgoraProfileInput;
}

export function computeAgoraReadiness(input: {
  project?: unknown;
  listing?: unknown;
  profile: TenantAgoraProfileInput;
  globalPercentage: number;
  globalModules?: Array<{ productKey: string; title: string; status: string; progressPercentage: number }>;
}): AgoraReadiness {
  const { profile, globalPercentage } = input;
  const comingSoon = profile.cta.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(profile.cta.label);
  const hasAccessLink = Boolean(
    profile.website || profile.links.iosAppStore || profile.links.googlePlay || profile.links.deepLink,
  );
  const hasPriceOrFree = profile.accessType === 'free' || Boolean(profile.price) || profile.accessType === 'license' || profile.accessType === 'gated' || profile.accessType === 'premium';
  const priceOk = profile.accessType === 'free' || Number(profile.price) > 0;

  const items: AgoraReadinessItem[] = [
    {
      id: 'identity',
      labelEs: 'Identidad y propuesta de valor',
      labelEn: 'Identity & value proposition',
      descriptionEs: 'Título, tagline y una descripción de al menos 120 caracteres que explique qué es y para quién.',
      descriptionEn: 'Title, tagline and a description of at least 120 characters explaining what it is and for whom.',
      completed: profile.title.length >= 2 && profile.tagline.length >= 10 && profile.description.length >= 120,
      weight: 2,
      actionHint: 'Identidad',
    },
    {
      id: 'brand-assets',
      labelEs: 'Logo y portada',
      labelEn: 'Logo & cover',
      descriptionEs: 'Logo y portada HTTPS para que la ficha se vea profesional en Agora.',
      descriptionEn: 'HTTPS logo and cover so the listing looks professional on Agora.',
      completed: Boolean(isHttpsUrl(profile.logoUrl) && isHttpsUrl(profile.coverUrl)),
      weight: 1,
      actionHint: 'Identidad',
    },
    {
      id: 'website',
      labelEs: 'Web oficial',
      labelEn: 'Official website',
      descriptionEs: 'Sitio HTTPS del tenant; se añade automáticamente a los dominios permitidos de Agora.',
      descriptionEn: 'Tenant HTTPS site; it is automatically added to Agora allowed domains.',
      completed: Boolean(profile.website && isHttpsUrl(profile.website)),
      weight: 1,
      actionHint: 'Enlaces',
    },
    {
      id: 'access-link',
      labelEs: 'Enlace de acceso o descarga',
      labelEn: 'Access or download link',
      descriptionEs: 'Web, App Store, Google Play o deep link para que el usuario pueda avanzar.',
      descriptionEn: 'Web, App Store, Google Play or deep link so users can take the next step.',
      completed: hasAccessLink,
      weight: 2,
      actionHint: 'Enlaces',
    },
    {
      id: 'community',
      labelEs: 'Comunidad / Discord',
      labelEn: 'Community / Discord',
      descriptionEs: 'Enlace a Discord para discusiones y gobernanza (además de las redes del tenant).',
      descriptionEn: 'Discord link for discussions and governance (plus tenant social networks).',
      completed: Boolean(profile.links.discord),
      weight: 1,
      actionHint: 'Enlaces',
    },
    {
      id: 'socials',
      labelEs: 'Redes sociales del tenant',
      labelEn: 'Tenant social networks',
      descriptionEs: 'Al menos una red oficial (X, Telegram, Instagram, YouTube o LinkedIn).',
      descriptionEn: 'At least one official network (X, Telegram, Instagram, YouTube or LinkedIn).',
      completed: Boolean(
        profile.links.x || profile.links.telegram || profile.links.instagram || profile.links.youtube || profile.links.linkedin,
      ),
      weight: 1,
      actionHint: 'Enlaces',
    },
    {
      id: 'media',
      labelEs: 'Capturas del producto',
      labelEn: 'Product screenshots',
      descriptionEs: 'Al menos una captura HTTPS (recomendado 2–4) para mostrar el producto real.',
      descriptionEn: 'At least one HTTPS screenshot (2–4 recommended) showing the real product.',
      completed: profile.screenshots.length >= 1,
      weight: 1,
      actionHint: 'Identidad',
    },
    {
      id: 'offer',
      labelEs: 'Oferta y acceso listos',
      labelEn: 'Offer & access ready',
      descriptionEs: 'Tipo de acceso/membresía, precio definido por el tenant si aplica y CTA que no sea “Próximamente”.',
      descriptionEn: 'Access/membership type, tenant-defined price if applicable and a CTA that is not “Coming soon”.',
      completed: Boolean(profile.pageLayoutType) && hasPriceOrFree && priceOk && !comingSoon,
      weight: 2,
      actionHint: 'Oferta',
    },
    {
      id: 'platforms',
      labelEs: 'Plataformas declaradas',
      labelEn: 'Declared platforms',
      descriptionEs: 'Indica dónde vive el producto: web, iOS, Android o Telegram.',
      descriptionEn: 'Indicate where the product lives: web, iOS, Android or Telegram.',
      completed: profile.platforms.length > 0,
      weight: 1,
      actionHint: 'Identidad',
    },
  ];

  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const completedWeight = items.reduce((sum, item) => sum + (item.completed ? item.weight : 0), 0);
  const agoraPercentage = totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;
  const safeGlobal = Math.max(0, Math.min(100, Math.round(Number(globalPercentage) || 0)));
  const combinedPercentage = Math.round(agoraPercentage * 0.8 + safeGlobal * 0.2);

  return {
    agoraPercentage,
    globalPercentage: safeGlobal,
    combinedPercentage,
    isReady: agoraPercentage >= 80 && safeGlobal >= 50,
    items,
    globalModules: input.globalModules ?? [],
  };
}
