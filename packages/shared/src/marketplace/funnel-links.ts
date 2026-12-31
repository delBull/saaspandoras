/**
 * Enlaces canónicos del marketplace hacia los embudos de captación de tenants.
 * Reutiliza las landings existentes (no crea embudos paralelos):
 * - `/es/redes/proyectos` (Hermes/Growth, `/api/verticals/lead`)
 * - `/es/rwa/aplicar` (due diligence RWA; `/apply` redirige aquí)
 * con UTM + `origen` para atribución en Growth CRM.
 */

export const MARKETING_SITE_URL = 'https://pandoras.finance';
export const AGORA_WEB_URL = 'https://app.pandoras.finance';
export const MARKETPLACE_UTM_SOURCE = 'pandoras_marketplace';

export interface FunnelLinkOptions {
  content?: string;
  campaign?: string;
  locale?: 'es' | 'en';
}

function build(path: string, options: FunnelLinkOptions & { origen: string }): string {
  const params = new URLSearchParams({
    utm_source: MARKETPLACE_UTM_SOURCE,
    utm_medium: 'marketplace',
    utm_campaign: options.campaign || 'agora_marketplace',
    origen: options.origen,
  });
  if (options.content) params.set('utm_content', options.content);
  return `${MARKETING_SITE_URL}${path}?${params.toString()}`;
}

/** Embudo de captación de proyectos/pymes (Hermes + Growth). */
export function tenantAcquisitionUrl(options: FunnelLinkOptions = {}): string {
  const path = options.locale === 'en' ? '/en/redes/proyectos' : '/es/redes/proyectos';
  return build(path, { ...options, origen: 'agora_marketplace_tenant' });
}

/** Embudo RWA due diligence (`/apply` legacy redirige a `/es/rwa/aplicar`). */
export function rwaApplicationUrl(options: FunnelLinkOptions = {}): string {
  const path = options.locale === 'en' ? '/en/rwa/apply' : '/es/rwa/aplicar';
  return build(path, { ...options, origen: 'agora_marketplace_rwa' });
}

/** Link del sitio de marketing hacia Agora (cross-link bidireccional). */
export function marketplaceAttributionUrl(content = 'referral'): string {
  const params = new URLSearchParams({
    utm_source: 'pandoras_marketing',
    utm_medium: 'referral',
    utm_campaign: 'agora_marketplace',
    utm_content: content,
  });
  return `${AGORA_WEB_URL}?${params.toString()}`;
}
