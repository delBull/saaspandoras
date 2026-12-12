/**
 * 🧪 Aviso `NOTIFY_TEAM` — el mensaje debe identificar el lead.
 *
 * Es el aviso canónico de lead (Growth Engine → Discord del proyecto). Antes no
 * llevaba el `id` del lead ni un enlace que abriera el registro, así que el equipo
 * tenía que buscarlo por correo. Este test fija que el id viaje en el mensaje.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn(async (_url?: unknown, _init?: unknown) => ({ ok: true, status: 204 }));

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/1/global';
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.DISCORD_WEBHOOK_URL;
});

describe('notifyGrowthLead', () => {
  it('incluye la referencia del lead en el aviso', async () => {
    const { notificationService, ensureNotificationServiceConfigured } = await import('../notifications');
    ensureNotificationServiceConfigured();

    const ok = await notificationService.notifyGrowthLead(
      {
        id: 'lead-abc-123',
        email: 'ana@example.com',
        name: 'Ana',
        phoneNumber: '5215500000000',
        intent: 'invest',
        score: 88,
        priorityScore: 150,
        metadata: { tags: ['B2C_FULL_UNIT'] },
      },
      { name: 'Pandoras Growth OS', discordWebhookUrl: 'https://discord.com/api/webhooks/1/project' },
    );

    expect(ok).toBe(true);
    const body = JSON.parse(String((fetchMock.mock.calls.at(-1)?.[1] as any)?.body));
    const description = String(body.embeds[0].description);

    expect(description).toContain('lead-abc-123');
    expect(description).toContain('Ana');
    // Sigue yendo al canal del proyecto, no al global.
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toContain('/1/project');
  });
});
