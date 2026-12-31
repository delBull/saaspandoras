import { describe, expect, it } from 'vitest';
import {
  MarketplaceApiError,
  fetchMarketplaceListings,
  submitMarketplaceLead,
} from '@saasfly/shared';

describe('Agora API client (compartido web/TMA/nativa)', () => {
  it('parsea listings públicos del contrato v1', async () => {
    const fetcher = async () =>
      new Response(
        JSON.stringify({ success: true, timestamp: 't', total: 1, items: [{ slug: 'snarai' }] }),
        { status: 200 },
      );
    const data = await fetchMarketplaceListings({ fetcher: fetcher as any });
    expect(data.total).toBe(1);
    expect(data.items[0]?.slug).toBe('snarai');
  });

  it('falla explícitamente si el marketplace responde 503', async () => {
    const fetcher = async () =>
      new Response(JSON.stringify({ success: false, error: 'SERVICE_UNAVAILABLE' }), { status: 503 });
    await expect(fetchMarketplaceListings({ fetcher: fetcher as any })).rejects.toBeInstanceOf(
      MarketplaceApiError,
    );
  });

  it('envía lead consentido y propaga RATE_LIMITED', async () => {
    const okFetcher = async () =>
      new Response(JSON.stringify({ ok: true, listingSlug: 'snarai', tenantSlug: 'snarai' }), { status: 200 });
    const res = await submitMarketplaceLead(
      { listingSlug: 'snarai', name: 'Ana', email: 'ana@example.com', consent: true },
      { fetcher: okFetcher as any },
    );
    expect(res).toMatchObject({ ok: true, tenantSlug: 'snarai' });

    const limitedFetcher = async () =>
      new Response(JSON.stringify({ ok: false, error: 'RATE_LIMITED' }), { status: 429 });
    await expect(
      submitMarketplaceLead(
        { listingSlug: 'snarai', name: 'Ana', email: 'ana@example.com', consent: true },
        { fetcher: limitedFetcher as any },
      ),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });
});
