import { beforeEach, describe, expect, it, vi } from 'vitest';

const subscribeEmailConsent = vi.fn();
const checkRateLimit = vi.fn();

vi.mock('@/lib/newsletter/store', () => ({
  subscribeEmailConsent: (...args: any[]) => subscribeEmailConsent(...args),
}));
vi.mock('@/lib/deal-signing/rate-limit', () => ({
  checkRateLimit: (...args: any[]) => checkRateLimit(...args),
}));

import { POST } from '../route';

function post(body: any, headers: Record<string, string> = {}) {
  return POST(
    new Request('https://dash.pandoras.finance/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ allowed: true });
  subscribeEmailConsent.mockResolvedValue({ ok: true, created: true });
});

describe('POST /api/newsletter/subscribe', () => {
  it('registra la suscripción con org normalizada y datos de request', async () => {
    const res = await post({ email: 'Persona@Example.com', org: 'org_snarai' }, { 'user-agent': 'vitest' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
    expect(subscribeEmailConsent).toHaveBeenCalledWith({
      orgSlug: 'snarai',
      email: 'persona@example.com',
      ip: '203.0.113.9',
      userAgent: 'vitest',
    });
  });

  it('rechaza JSON inválido y validación de correo/org', async () => {
    expect((await post('no-json')).status).toBe(400);
    subscribeEmailConsent.mockRejectedValueOnce(new Error('VALIDATION_ERROR: correo inválido.'));
    const res = await post({ email: 'mal' });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: 'VALIDATION_ERROR' });
  });

  it('aplica rate limit fail-closed', async () => {
    checkRateLimit.mockResolvedValueOnce({ allowed: false });
    const res = await post({ email: 'a@b.com' });
    expect(res.status).toBe(429);
    expect(subscribeEmailConsent).not.toHaveBeenCalled();
  });

  it('devuelve 500 explícito si la DB falla', async () => {
    subscribeEmailConsent.mockRejectedValueOnce(new Error('connection refused'));
    const res = await post({ email: 'a@b.com' });
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ ok: false, error: 'UNAVAILABLE' });
  });
});
