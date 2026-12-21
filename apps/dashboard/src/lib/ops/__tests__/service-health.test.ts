import { describe, expect, it, vi } from 'vitest';
import {
  buildServiceFailureText,
  buildServiceRecoveryText,
  checkServiceProbe,
  shouldSendFailureAlert,
  shouldSendRecoveryAlert,
} from '../service-health';

describe('alertas de caída de servicio', () => {
  it('marca ok cuando el endpoint responde 200 y el payload esperado', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const result = await checkServiceProbe(
      {
        name: 'hermes',
        url: 'https://example.test/health',
        validate: (payload) => (payload as { ok?: boolean }).ok === true,
      },
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('marca fallo con HTTP no esperado, payload inválido o error de red', async () => {
    const badStatus = await checkServiceProbe(
      { name: 'a', url: 'https://example.test/a' },
      (async () => new Response('down', { status: 503 })) as unknown as typeof fetch,
    );
    expect(badStatus).toMatchObject({ ok: false, status: 503, error: 'HTTP 503' });

    const badPayload = await checkServiceProbe(
      {
        name: 'b',
        url: 'https://example.test/b',
        validate: (payload) => (payload as { ok?: boolean }).ok === true,
      },
      (async () => new Response(JSON.stringify({ ok: false }), { status: 200 })) as unknown as typeof fetch,
    );
    expect(badPayload).toMatchObject({ ok: false, status: 200, error: 'respuesta inesperada' });

    const networkError = await checkServiceProbe(
      { name: 'c', url: 'https://example.test/c' },
      (async () => {
        throw new Error('connect ETIMEDOUT');
      }) as unknown as typeof fetch,
    );
    expect(networkError.ok).toBe(false);
    expect(networkError.error).toContain('ETIMEDOUT');
  });

  it('construye aviso de caída y de recuperación con datos reales', () => {
    const failed = [
      { name: 'dashboard_hermes_health', url: 'https://x', ok: false, status: 503, latencyMs: 12 },
      { name: 'marketing_site', url: 'https://y', ok: false, latencyMs: 8, error: 'timeout' },
    ];
    const failure = buildServiceFailureText(failed, new Date('2026-12-21T21:00:00.000Z'));
    expect(failure).toContain('Servicio caído');
    expect(failure).toContain('dashboard_hermes_health');
    expect(failure).toContain('HTTP 503');
    expect(failure).toContain('marketing_site');
    expect(failure).toContain('timeout');

    const recovery = buildServiceRecoveryText(
      [{ name: 'marketing_site', url: 'https://y', ok: true, status: 200, latencyMs: 42 }],
      new Date('2026-12-21T21:15:00.000Z'),
    );
    expect(recovery).toContain('Servicio recuperado');
    expect(recovery).toContain('42 ms');
  });

  it('deduplica caídas durante el cooldown y avisa una sola recuperación', () => {
    const now = new Date('2026-12-21T21:00:00.000Z');
    expect(shouldSendFailureAlert(undefined, now)).toBe(true);
    expect(
      shouldSendFailureAlert(
        { name: 'x', status: 'down', lastAlertAt: new Date('2026-12-21T20:30:00.000Z') },
        now,
      ),
    ).toBe(false);
    expect(
      shouldSendFailureAlert(
        { name: 'x', status: 'down', lastAlertAt: new Date('2026-12-21T19:59:00.000Z') },
        now,
      ),
    ).toBe(true);
    expect(shouldSendRecoveryAlert({ name: 'x', status: 'down', lastAlertAt: now })).toBe(true);
    expect(shouldSendRecoveryAlert({ name: 'x', status: 'up', lastAlertAt: null })).toBe(false);
    expect(shouldSendRecoveryAlert(undefined)).toBe(false);
  });
});
