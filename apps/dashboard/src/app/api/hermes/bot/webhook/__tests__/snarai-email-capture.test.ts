import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const registerEmailConsent = vi.fn();
const sendTenantTelegramMessage = vi.fn();
const resolveMock = vi.fn();

vi.mock('@saasfly/hermes-core', async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    InterlocutorResolver: { resolve: (...args: unknown[]) => resolveMock(...args) },
    getDefaultRuntime: vi.fn(),
    HermesTenantMembershipService: class {
      async getAuthorizedTenants() {
        return [];
      }
    },
  };
});

vi.mock('@saasfly/db', () => ({
  db: {
    query: {
      projects: {
        findFirst: vi.fn().mockResolvedValue({
          id: 17,
          slug: 'snarai',
          title: "S'Narai",
          extraConfig: {},
          tenantRuntimeConfig: {},
        }),
      },
    },
    update: vi.fn(),
  },
}));

vi.mock('@saasfly/shared', () => ({
  OrganizationSDK: {
    resolve: vi.fn().mockResolvedValue({ organizationId: 'uuid-snarai', name: "S'Narai" }),
  },
  BUSINESS_ENTITY_DIMENSIONS: ['IDENTITY', 'PRODUCT', 'PRICING', 'OPERATIONS', 'CUSTOMERS', 'MARKET', 'COMPLIANCE', 'OTHER'],
}));

vi.mock('@/lib/telegram/tenant-bot', () => ({
  buildAskEmailText: () => 'ask',
  buildDeliveredText: (_m: unknown, _b: unknown, url: string, email: string) =>
    `Registrado ${email}. Documento: ${url}`,
  buildRetryText: () => 'retry',
  extractEmail: (text: string) => {
    const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    return match ? match[0].toLowerCase() : null;
  },
  parseStartCommand: (text: string) => {
    const match = text.trim().match(/^\/start(?:\s+(\S+))?/);
    return { isStart: Boolean(match), origin: match?.[1]?.toLowerCase() ?? null };
  },
  registerEmailConsent: (...args: unknown[]) => registerEmailConsent(...args),
  resolveBrandName: () => "S'NARAI",
  resolveConsentSource: (origin: string | null) => (origin ? `telegram:${origin}` : 'telegram'),
  resolveDocumentUrl: () => 'https://snarai.aztecaz.xyz/portal',
  resolveTenantMessages: () => ({
    welcome: 'welcome',
    askEmail: 'ask',
    delivered: 'delivered',
    retry: 'retry',
    rateLimited: 'rate',
  }),
  sendTelegramMessage: (...args: unknown[]) => sendTenantTelegramMessage(...args),
}));

import { POST } from '../route';
import { setActiveNonceStore, MemoryNonceStore } from '@saasfly/hermes-core';

describe("Telegram S'Narai — captura de correo dentro de Hermes", () => {
  const SECRET = 'snarai_secret_test_123456';

  beforeEach(() => {
    process.env.TELEGRAM_WEBHOOK_SECRET_SNARAI = SECRET;
    process.env.TELEGRAM_SNARAI_BOT_TOKEN = 'test-token';
    setActiveNonceStore(new MemoryNonceStore());
    registerEmailConsent.mockReset();
    sendTenantTelegramMessage.mockReset();
    resolveMock.mockReset();
    resolveMock.mockResolvedValue({
      actorId: 'tg_lead_1',
      name: 'Lead',
      isBoss: false,
      isCollaborator: false,
      tenantSlug: 'snarai',
      tenantContext: { tenantSlug: 'snarai' },
      canonicalIdentity: { id: 'tg_lead_1', provider: 'TELEGRAM' },
    });
    registerEmailConsent.mockResolvedValue({ ok: true });
    sendTenantTelegramMessage.mockResolvedValue({ ok: true, status: 200 });
  });

  it('registra consentimiento con origen y entrega documento al recibir un correo', async () => {
    const req = new NextRequest('http://localhost/api/hermes/bot/webhook?tenant=snarai', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': SECRET,
      },
      body: JSON.stringify({
        update_id: 9001,
        message: {
          message_id: 11,
          from: { id: 555001, first_name: 'Lead' },
          chat: { id: 555001 },
          text: '/start reel_07 ana@example.com',
        },
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.registered).toBe(true);
    expect(registerEmailConsent).toHaveBeenCalledWith({
      org: 'snarai',
      email: 'ana@example.com',
      source: 'telegram:reel_07',
    });
    expect(sendTenantTelegramMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        token: 'test-token',
        chatId: '555001',
      }),
    );
    expect(sendTenantTelegramMessage.mock.calls[0]![0].text).toContain('https://snarai.aztecaz.xyz/portal');
  });
});
