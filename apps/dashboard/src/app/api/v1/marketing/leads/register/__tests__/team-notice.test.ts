/**
 * 🧪 `/api/v1/marketing/leads/register` — un solo aviso al equipo por lead.
 *
 * Antes, un lead B2B podía producir hasta tres mensajes para el mismo evento:
 * `NOTIFY_TEAM` (Discord del proyecto), el canal `leads` del tenant y la alerta
 * de plataforma. En `snarai` los dos canales de Discord tienen URLs distintas, así
 * que el mismo lead aterrizaba en dos servidores.
 *
 * Regla que fija este test:
 *  - con webhook propio del proyecto, el canal `leads` del tenant NO se repite
 *    (queda sólo el aviso in-app) y no hay alerta de plataforma redundante;
 *  - sin webhook de proyecto se mantiene el canal del tenant y la alerta de
 *    plataforma para no dejar al lead sin aviso.
 */

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const notifyLeadCaptured = vi.fn(
  async (_input: Record<string, unknown>) => ({ inApp: true, webhook: 'SENT' as const }),
);
const queueEvent = vi.fn(async (_clientType: string, _event: string, _body?: unknown) => undefined);
const processPendingEvents = vi.fn(async (_limit?: number) => undefined);

let projectDiscordWebhook: string | null = 'https://discord.com/api/webhooks/1441/project';
const fetchMock = vi.fn(async (_url?: unknown, _init?: unknown) => ({ ok: true, status: 204 }));

vi.mock('@saasfly/hermes-core', () => ({ notifyLeadCaptured }));

vi.mock('@/lib/integrations/webhook-service', () => ({
  WebhookService: { queueEvent },
}));

vi.mock('@/lib/integrations/webhook-processor', () => ({
  WebhookProcessor: { processPendingEvents },
}));

vi.mock('@/lib/integrations/auth', () => ({
  IntegrationKeyService: {
    validateKey: vi.fn(async () => ({ projectId: 17, keyType: 'secret', keyEnv: 'production' })),
  },
}));

vi.mock('@/lib/domain/attribution-resolver', () => ({
  AttributionResolver: {
    resolve: vi.fn(async () => ({
      campaignId: null,
      assetId: null,
      source: null,
      creatorId: null,
      trackerId: null,
    })),
  },
}));

vi.mock('@/lib/marketing/identity-service', () => ({
  IdentityService: { getIdentityHash: () => 'identity-hash' },
}));

vi.mock('@/lib/marketing/scoring-engine', () => ({
  AttributionManager: { logTouch: vi.fn(async () => undefined) },
}));

vi.mock('@/lib/marketing/growth-engine/actions', () => ({
  executeGrowthActions: vi.fn(async () => ({ success: true })),
  computeNextGrowthMetadata: vi.fn((meta: unknown) => meta),
}));

vi.mock('@saasfly/shared', () => ({
  IdentityResolver: { resolveIdentity: vi.fn(async () => 'identity-uuid') },
  resolveProjectSlug: (slug: string) => slug,
  detectProductFromOrigin: () => ({ productFamily: 'INFRASTRUCTURE', product: 'TOKENIZATION' }),
  withSecurity: (handler: unknown) => handler,
  apiRateLimiter: {},
}));

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    normalizeLeadSource: (value: unknown) => (typeof value === 'string' ? value : null),
    recordMissingLeadSource: vi.fn(async () => undefined),
  };
});

const insertedLead = {
  id: 'lead-register-1',
  name: 'Ana',
  email: 'ana@example.com',
  phoneNumber: null,
  walletAddress: null,
  projectId: 17,
  scope: 'b2b',
  intent: 'explore',
  status: 'active',
  quality: 'low',
  score: 50,
  origin: 'growth-os',
  referrer: null,
  crmStage: 'LEAD',
  metadata: {},
};

vi.mock('@saasfly/db', () => {
  const returning = vi.fn(async () => [insertedLead]);
  return {
    db: {
      query: {
        projects: {
          findFirst: vi.fn(async () => ({
            id: 17,
            slug: 'snarai',
            title: "S'Narai",
            businessCategory: 'residential_real_estate',
            allowedDomains: [],
            discordWebhookUrl: projectDiscordWebhook,
            description: null,
            tagline: null,
            whatsappPhone: null,
          })),
        },
        integrationClients: { findFirst: vi.fn(async () => null) },
        users: { findFirst: vi.fn(async () => null) },
        marketingLeads: { findFirst: vi.fn(async () => null) },
        ambassadors: { findFirst: vi.fn(async () => null) },
        shortlinks: { findFirst: vi.fn(async () => null) },
      },
      insert: vi.fn(() => ({ values: () => ({ returning }) })),
      update: vi.fn(() => ({ set: () => ({ where: () => ({ returning }) }) })),
      select: vi.fn(() => ({
        from: () => ({ where: () => Promise.resolve([]) }),
      })),
    },
  };
});

const { POST } = await import('../route');

function request(body: Record<string, unknown>) {
  return new NextRequest('http://localhost:3000/api/v1/marketing/leads/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': 'pk_live_test' },
    body: JSON.stringify(body),
  });
}

const b2bBody = {
  email: 'ana@example.com',
  name: 'Ana',
  projectId: 17,
  scope: 'b2b',
  consent: true,
  metadata: { company: 'Fondo Ana', moduleInterest: 'RWA' },
  origin: 'https://dash.pandoras.finance/growth-os',
};

beforeEach(() => {
  notifyLeadCaptured.mockClear();
  queueEvent.mockClear();
  processPendingEvents.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS = 'https://discord.com/api/webhooks/999/platform';
  projectDiscordWebhook = 'https://discord.com/api/webhooks/1441/project';
});

describe('register — un solo aviso al equipo', () => {
  it('con webhook de proyecto: el canal del tenant no repite y no hay alerta de plataforma', async () => {
    const res = await POST(request(b2bBody));
    expect(res.status).toBe(200);

    expect(notifyLeadCaptured).toHaveBeenCalledTimes(1);
    expect(notifyLeadCaptured.mock.calls[0]![0]).toMatchObject({
      canonicalOrgId: 'snarai',
      notifyChannelWebhook: false,
    });

    // Ni el embed del tenant ni la alerta de plataforma salen a Discord por esta ruta.
    const discordCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('discord.com'),
    );
    expect(discordCalls).toHaveLength(0);
  });

  it('sin webhook de proyecto: el canal del tenant sí avisa y la plataforma también', async () => {
    projectDiscordWebhook = null;

    const res = await POST(request(b2bBody));
    expect(res.status).toBe(200);

    expect(notifyLeadCaptured.mock.calls[0]![0]).toMatchObject({
      canonicalOrgId: 'snarai',
      notifyChannelWebhook: true,
    });

    const platformCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes('/999/platform'),
    );
    expect(platformCalls).toHaveLength(1);
  });

  it('el webhook de integración (`lead.new`) se conserva: es otro flujo', async () => {
    await POST(request(b2bBody));

    expect(queueEvent).toHaveBeenCalledTimes(1);
    expect(queueEvent.mock.calls[0]![1]).toBe('lead.new');
  });
});
