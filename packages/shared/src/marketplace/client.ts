/**
 * Cliente HTTP tipado del Marketplace Agora (contrato v1).
 * Sin dependencias de runtime: sirve para web, TMA y app nativa por igual.
 */

import type {
  MarketplaceListingDto,
  MarketplaceListingsResponseDto,
} from './listing';

export interface MarketplaceRequestOptions {
  /** Base URL de Agora (p. ej. https://app.pandoras.finance). Vacío = origen actual. */
  baseUrl?: string;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
}

export class MarketplaceApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message?: string) {
    super(message || code);
    this.name = 'MarketplaceApiError';
    this.status = status;
    this.code = code;
  }
}

function base(options?: MarketplaceRequestOptions): string {
  return (options?.baseUrl || '').replace(/\/$/, '');
}

async function parseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** GET /api/v1/marketplace/listings — sólo listings PUBLISHED curados. */
export async function fetchMarketplaceListings(
  options?: MarketplaceRequestOptions,
): Promise<MarketplaceListingsResponseDto> {
  const doFetch = options?.fetcher ?? fetch;
  const res = await doFetch(`${base(options)}/api/v1/marketplace/listings`, {
    method: 'GET',
    signal: options?.signal,
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<MarketplaceListingsResponseDto & { error?: string }>(res);
  if (!res.ok || !data?.success) {
    throw new MarketplaceApiError(
      res.status,
      data?.error || 'MARKETPLACE_UNAVAILABLE',
      'No fue posible consultar el marketplace.',
    );
  }
  return data;
}

/** GET /api/v1/marketplace/listings/[slug] — detalle público. */
export async function fetchMarketplaceListing(
  slug: string,
  options?: MarketplaceRequestOptions,
): Promise<MarketplaceListingDto> {
  const doFetch = options?.fetcher ?? fetch;
  const safeSlug = encodeURIComponent(String(slug || '').trim().toLowerCase());
  const res = await doFetch(`${base(options)}/api/v1/marketplace/listings/${safeSlug}`, {
    method: 'GET',
    signal: options?.signal,
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<{ success?: boolean; item?: MarketplaceListingDto; error?: string }>(res);
  if (!res.ok || !data?.success || !data.item) {
    throw new MarketplaceApiError(res.status, data?.error || 'NOT_FOUND', 'Listing no disponible.');
  }
  return data.item;
}

export type MarketplaceEventType = 'view' | 'click' | 'lead';
export type MarketplaceEventChannel = 'web' | 'mobile' | 'tma' | 'unknown';

export interface MarketplaceEventInput {
  listingSlug: string;
  eventType: MarketplaceEventType;
  channel?: MarketplaceEventChannel;
  /** Identificador del destino (appstore, web, deepLink, share...). */
  target?: string;
  path?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
}

/**
 * POST /api/v1/marketplace/events — analítica anónima de marketplace
 * (sin PII). Fire-and-forget: nunca lanza ni bloquea la UI.
 */
export async function trackMarketplaceEvent(
  input: MarketplaceEventInput,
  options?: MarketplaceRequestOptions,
): Promise<boolean> {
  try {
    const doFetch = options?.fetcher ?? fetch;
    const res = await doFetch(`${base(options)}/api/v1/marketplace/events`, {
      method: 'POST',
      signal: options?.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface MarketplaceLeadInput {
  listingSlug: string;
  name: string;
  email: string;
  phone?: string;
  message?: string;
  consent: true;
  landingPage?: string;
  gclid?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  /** Honeypot: debe ir vacío en personas reales. */
  website_url?: string;
}

/** POST /api/v1/marketplace/leads — lead consentido al CRM del tenant. */
export async function submitMarketplaceLead(
  input: MarketplaceLeadInput,
  options?: MarketplaceRequestOptions,
): Promise<{ ok: true; listingSlug: string; tenantSlug: string }> {
  const doFetch = options?.fetcher ?? fetch;
  const res = await doFetch(`${base(options)}/api/v1/marketplace/leads`, {
    method: 'POST',
    signal: options?.signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{
    ok?: boolean;
    error?: string;
    listingSlug?: string;
    tenantSlug?: string;
  }>(res);
  if (!res.ok || !data?.ok) {
    throw new MarketplaceApiError(res.status, data?.error || 'LEAD_FAILED');
  }
  return {
    ok: true,
    listingSlug: data.listingSlug || input.listingSlug,
    tenantSlug: data.tenantSlug || '',
  };
}
