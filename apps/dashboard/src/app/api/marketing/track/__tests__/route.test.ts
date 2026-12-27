import { beforeEach, describe, expect, it, vi } from 'vitest';

const isKnownFunnelOrg = vi.fn();
const recordFunnelEvent = vi.fn();

vi.mock('@/lib/marketing/funnel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/marketing/funnel')>();
  return {
    ...actual,
    isKnownFunnelOrg: (...args: any[]) => isKnownFunnelOrg(...args),
    recordFunnelEvent: (...args: any[]) => recordFunnelEvent(...args),
  };
});

import { POST } from '../route';

function post(body: any, headers: Record<string, string> = {}) {
  return POST(
    new Request('https://dash.pandoras.finance/api/marketing/track', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.7', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  isKnownFunnelOrg.mockResolvedValue(true);
  recordFunnelEvent.mockResolvedValue(undefined);
});

describe('POST /api/marketing/track', () => {
  it('guarda un evento válido del embudo con metadatos saneados', async () => {
    const res = await post({
      org: 'org_snarai',
      sessionId: 'session-123456',
      event: 'cta_click',
      path: '/r/snarai/expediente',
      deliverableCode: 'D2',
      keyword: 'EXPEDIENTE',
      utmSource: 'instagram_dm',
      utmCampaign: 'keyword_expediente',
      metadata: { label: 'Abrir PDF', host: 'dash.pandoras.finance', bad: { nested: true } },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
    expect(recordFunnelEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        org: 'snarai',
        event: 'cta_click',
        deliverableCode: 'D2',
        keyword: 'EXPEDIENTE',
        metadata: { label: 'Abrir PDF', host: 'dash.pandoras.finance' },
      }),
    );
  });

  it('rechaza org desconocida, evento no permitido y JSON inválido', async () => {
    expect((await post('no-json')).status).toBe(400);
    expect((await post({ org: 'snarai', sessionId: 'session-1234', event: 'dm_sent' })).status).toBe(400);
    isKnownFunnelOrg.mockResolvedValueOnce(false);
    expect((await post({ org: 'evil', sessionId: 'session-1234', event: 'page_view' })).status).toBe(400);
    expect(recordFunnelEvent).not.toHaveBeenCalled();
  });

  it('propaga error de almacenamiento como 500 explícito', async () => {
    recordFunnelEvent.mockRejectedValueOnce(new Error('db down'));
    const res = await post({ org: 'snarai', sessionId: 'session-1234', event: 'page_view' });
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ ok: false, error: 'STORAGE_ERROR' });
  });
});
