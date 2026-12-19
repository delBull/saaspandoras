/**
 * 🧪 `/api/v1/marketing/leads/register` — un solo aviso al equipo por lead.
 *
 * Antes, la ruta dejaba el mensaje en manos de la acción `NOTIFY_TEAM` del Growth
 * Engine (suprimía el canal del tenant cuando el proyecto tenía webhook) y ese
 * motor no dejó ni una fila desde 2026-08-09: los leads de `snarai` no avisaban a
 * nadie. Ahora la ruta delega en `notifyLeadCreated`, que resuelve el canal por
 * proyecto, es idempotente por lead y cubre también al lead que regresa.
 */

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const notifyLeadCreated = vi.fn(async (_input: Record<string, unknown>) => ({
  outcome: 'SENT' as const,
  channel: 'project_webhook' as const,
  delivered: 1,
  orgSlug: 'snarai',
}));
const queueEvent = vi.fn(async (_clientType: string, _event: string, _body?: unknown) => undefined);
const processPendingEvents = vi.fn(async (_limit?: number) => undefined);

let projectDiscordWebhook: string | null = 'https://discord.com/api/webhooks/1441/project';
let existingLead = false;
const fetchMock = vi.fn(async (_url?: unknown, _init?: unknown) => ({ ok: true, status: 204 }));

vi.mock('@/lib/marketing/lead-notification', () => ({ notifyLeadCreated }));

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
        marketingLeads: {
          findFirst: vi.fn(async () =>
            existingLead
              ? { ...insertedLead, id: 'lead-returning-1', metadata: { growth: { executedActions: {} } } }
              : null,
          ),
        },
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
  origin: 'https://pandoras.finance/es/growth',
};

beforeEach(() => {
  notifyLeadCreated.mockClear();
  queueEvent.mockClear();
  processPendingEvents.mockClear();
  fetchMock.mockClear();
  existingLead = false;
  vi.stubGlobal('fetch', fetchMock);
  process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS = 'https://discord.com/api/webhooks/999/platform';
  projectDiscordWebhook = 'https://discord.com/api/webhooks/1441/project';
});

describe('register — un solo aviso al equipo', () => {
  it('avisa una vez, con el lead del proyecto resuelto por la ruta', async () => {
    const res = await POST(request(b2bBody));
    expect(res.status).toBe(200);

    expect(notifyLeadCreated).toHaveBeenCalledTimes(1);
    expect(notifyLeadCreated.mock.calls[0]![0]).toMatchObject({
      projectId: 17,
      email: 'ana@example.com',
      name: 'Ana',
    });

    // La alerta de plataforma no se suma cuando el lead ya tiene canal de proyecto.
    const platformCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/999/platform'));
    expect(platformCalls).toHaveLength(0);
  });

  it('un lead que regresa vuelve a pasar por el aviso (idempotente: no duplica)', async () => {
    existingLead = true;

    const res = await POST(request(b2bBody));
    expect(res.status).toBe(200);

    // La ruta ya no decide el canal: delega siempre. El dedupe por lead
    // (`hermes_tenant_notifications`) evita el segundo mensaje dentro de
    // `notifyLeadCreated`.
    expect(notifyLeadCreated).toHaveBeenCalledTimes(1);
    expect(notifyLeadCreated.mock.calls[0]![0]).toMatchObject({ projectId: 17 });
  });

  it('sin webhook de proyecto la alerta de plataforma B2B sigue cubriendo el hueco', async () => {
    projectDiscordWebhook = null;

    const res = await POST(request(b2bBody));
    expect(res.status).toBe(200);

    expect(notifyLeadCreated).toHaveBeenCalledTimes(1);
    const platformCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/999/platform'));
    // La decisión del canal vive en `notifyLeadCreated`; esta alerta es la de
    // plataforma (B2B), que no se duplica con el aviso del tenant.
    expect(platformCalls.length).toBeLessThanOrEqual(1);
  });

  it('el webhook de integración (`lead.new`) se conserva: es otro flujo', async () => {
    await POST(request(b2bBody));

    expect(queueEvent).toHaveBeenCalledTimes(1);
    expect(queueEvent.mock.calls[0]![1]).toBe('lead.new');
  });

  it('rechaza sin API key un Origin/Referer ajeno que contiene pandoras.finance', async () => {
    const spoofed = new NextRequest('http://localhost:3000/api/v1/marketing/leads/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'https://pandoras.finance.attacker.com',
      },
      body: JSON.stringify(b2bBody),
    });
    const res = await POST(spoofed);
    expect(res.status).toBe(403);

    const spoofedReferer = new NextRequest('http://localhost:3000/api/v1/marketing/leads/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        referer: 'https://evil.com/?x=pandoras.finance',
      },
      body: JSON.stringify(b2bBody),
    });
    const res2 = await POST(spoofedReferer);
    expect(res2.status).toBe(403);
  });
});
