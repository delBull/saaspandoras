import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DeveloperDomainService } from '../developers.service';
import { db } from '@saasfly/db-core';

vi.mock('@saasfly/db-core', () => {
  const limit = vi.fn();
  const where = vi.fn(() => ({ limit, orderBy: vi.fn(() => ({ limit })) }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  const returning = vi.fn();
  const values = vi.fn(() => ({ returning }));
  const insert = vi.fn(() => ({ values }));
  const update = vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn() })) }));
  return {
    db: {
      select,
      insert,
      update,
      query: {
        installedProducts: { findFirst: vi.fn() },
        integrationClients: { findFirst: vi.fn() },
      },
    },
    projects: { id: 'id', slug: 'slug', title: 'title', isSimulationMode: 'isSimulationMode' },
    installedProducts: {
      projectId: 'projectId',
      productFamily: 'productFamily',
      product: 'product',
    },
    integrationClients: {
      id: 'id',
      projectId: 'projectId',
      environment: 'environment',
      isActive: 'isActive',
      revokedAt: 'revokedAt',
      keyFingerprint: 'keyFingerprint',
      createdAt: 'createdAt',
      callbackUrl: 'callbackUrl',
      callbackSecretHash: 'callbackSecretHash',
      name: 'name',
      permissions: 'permissions',
      lastUsedAt: 'lastUsedAt',
    },
    webhookEvents: {
      id: 'id',
      clientId: 'clientId',
      event: 'event',
      status: 'status',
      attempts: 'attempts',
      nextRetryAt: 'nextRetryAt',
      createdAt: 'createdAt',
      updatedAt: 'updatedAt',
    },
    eq: vi.fn((a, b) => ({ eq: [a, b] })),
    and: vi.fn((...args) => ({ and: args })),
    inArray: vi.fn((a, b) => ({ inArray: [a, b] })),
    desc: vi.fn((a) => ({ desc: a })),
    isNull: vi.fn((a) => ({ isNull: a })),
    isNotNull: vi.fn((a) => ({ isNotNull: a })),
    like: vi.fn((a, b) => ({ like: [a, b] })),
  };
});

vi.mock('@saasfly/shared', () => ({
  assertPortalPermission: (permissions: string[], required: string) => {
    if (!permissions.includes(required)) {
      throw new Error(`PERMISSION_DENIED: Missing permission '${required}'`);
    }
  },
  getDashboardDomain: () => 'dash.pandoras.finance',
  getDefaultCapabilities: (_product: string, plan: string) => ({
    api_access: true,
    webhooks: true,
    events_spine: true,
    leads_ingest: true,
    commerce_api: plan === 'growth' || plan === 'enterprise',
    hermes_a2a: plan === 'enterprise',
  }),
  getDefaultConnectors: () => ({
    webhook_dispatcher: true,
    api_keys: true,
    crypto_gateway: false,
  }),
  PRODUCT_REGISTRY: { DEV_ACCESS: { pricing: {} } },
  A2A_CAPABILITIES: [
    { id: 'hermes.status.read', label: 'Estado', detail: 'status' },
    { id: 'hermes.tasks.write', label: 'Tareas', detail: 'tasks' },
    { id: 'hermes.knowledge.grant', label: 'Elevada', detail: 'grant' },
  ],
  a2aLimitsForRole: () => ({ perHour: 120, perDay: 1000, maxDays: 90 }),
  isValidAgentId: (value: unknown) =>
    typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{2,63}$/i.test(value),
}));

vi.mock('@/lib/integrations/auth', () => ({
  IntegrationKeyService: { ensureKeyForProject: vi.fn() },
}));
vi.mock('@/lib/integrations/quota-metering', () => ({
  QuotaMeteringService: { getUsageMetrics: vi.fn() },
}));
vi.mock('@/lib/integrations/url-validator', () => ({
  validateWebhookDestinationUrl: vi.fn(),
}));
vi.mock('@/lib/integrations/webhook-secret', () => ({
  openWebhookSecret: vi.fn(),
  sealWebhookSecret: vi.fn(),
}));
vi.mock('@pandoras/core-webhooks', () => ({ sendWebhook: vi.fn() }));
vi.mock('@saasfly/hermes-core', () => ({
  SecurityAuditLogger: { logEvent: vi.fn().mockResolvedValue(undefined) },
  createAgent: vi.fn(),
  encryptSecret: vi.fn(),
}));

function context(permissions: string[]) {
  return {
    actorId: 'actor-1',
    sessionId: 'session-1',
    organizationId: 'org-1',
    organizationSlug: 'acme',
    role: 'owner' as const,
    permissions: permissions as never,
  };
}

const OWNER_PERMS = ['developer.api', 'settings.write'];

describe('DeveloperDomainService · seguridad', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const selectAny = db.select as unknown as ReturnType<typeof vi.fn>;
    selectAny.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: vi.fn().mockResolvedValue([
            { id: 7, slug: 'acme', title: 'Acme', isSimulationMode: true },
          ]),
          orderBy: () => ({ limit: vi.fn().mockResolvedValue([]) }),
        }),
      }),
    }));
  });

  function mockEntitlement(plan: string, status = 'active') {
    (db.query.installedProducts.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      plan,
      status,
      capabilities: {},
      connectors: {},
    });
  }

  it('getEntitlement exige permiso developer.api antes de tocar la DB', async () => {
    const service = new DeveloperDomainService(context(['organization.read']));
    await expect(service.getEntitlement()).rejects.toThrow('PERMISSION_DENIED');
    expect(db.query.installedProducts.findFirst).not.toHaveBeenCalled();
  });

  it('generateKey live rechaza con PAYMENT_REQUIRED en plan sandbox sin insertar', async () => {
    mockEntitlement('sandbox', 'trial');
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    await expect(service.generateKey('Backend', 'production')).rejects.toThrow('PAYMENT_REQUIRED');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('generateKey live en simulación exige owner (settings.write)', async () => {
    mockEntitlement('growth', 'active');
    const service = new DeveloperDomainService(context(['developer.api']));
    await expect(service.generateKey('Backend', 'production')).rejects.toThrow('PERMISSION_DENIED');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('activateProduction exige owner (settings.write) además del entitlement live', async () => {
    mockEntitlement('enterprise', 'active');
    const service = new DeveloperDomainService(context(['developer.api']));
    await expect(service.activateProduction()).rejects.toThrow('PERMISSION_DENIED');
  });

  it('revokeKey rechaza ids inválidos sin ejecutar update', async () => {
    mockEntitlement('growth', 'active');
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    await expect(service.revokeKey('not-a-uuid')).rejects.toThrow('VALIDATION_ERROR');
    expect(db.update).not.toHaveBeenCalled();
  });

  it('requestPlanUpgrade exige owner y plan self-serve válido', async () => {
    mockEntitlement('sandbox', 'trial');
    const adminService = new DeveloperDomainService(context(['developer.api']));
    await expect(adminService.requestPlanUpgrade('starter')).rejects.toThrow('PERMISSION_DENIED');

    const ownerService = new DeveloperDomainService(context(OWNER_PERMS));
    await expect(ownerService.requestPlanUpgrade('enterprise')).rejects.toThrow('VALIDATION_ERROR');
    await expect(ownerService.requestPlanUpgrade('sandbox')).rejects.toThrow('VALIDATION_ERROR');
  });

  it('requestPlanUpgrade no rebaja ni repite un plan ya activo', async () => {
    mockEntitlement('growth', 'active');
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    await expect(service.requestPlanUpgrade('starter')).rejects.toThrow('PLAN_NOT_UPGRADE');
    await expect(service.requestPlanUpgrade('growth')).rejects.toThrow('PLAN_NOT_UPGRADE');
  });

  it('requestPlanUpgrade deja pendingPlan sin activar el plan destino', async () => {
    mockEntitlement('sandbox', 'trial');
    const findFirst = db.query.installedProducts.findFirst as ReturnType<typeof vi.fn>;
    findFirst
      .mockResolvedValueOnce({ plan: 'sandbox', status: 'trial', capabilities: {}, connectors: {}, config: {} })
      .mockResolvedValueOnce({ id: 'ip-1', config: {} });
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    const result = await service.requestPlanUpgrade('starter');
    expect(result).toMatchObject({ plan: 'starter', billingPath: '/portal/acme/billing' });
    expect(db.update).toHaveBeenCalled();
    const setCall = (db.update as unknown as ReturnType<typeof vi.fn>).mock.results[0]?.value?.set;
    expect(setCall).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ pendingPlan: 'starter' }),
      }),
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('A2A de tenant no está habilitado en plan sandbox/growth', async () => {
    mockEntitlement('growth', 'active');
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    const state = await service.getTenantA2AState();
    expect(state.enabled).toBe(false);
    expect(state.agents).toEqual([]);
  });

  it('createTenantA2AAgent exige Enterprise y owner', async () => {
    mockEntitlement('growth', 'active');
    const service = new DeveloperDomainService(context(OWNER_PERMS));
    await expect(
      service.createTenantA2AAgent({
        agentId: 'agente-1',
        name: 'Agente',
        walletAddress: '0x' + '1'.repeat(40),
        capabilities: ['hermes.tasks.write'],
      }),
    ).rejects.toThrow('PLAN_REQUIRED');

    mockEntitlement('enterprise', 'active');
    const admin = new DeveloperDomainService(context(['developer.api']));
    await expect(
      admin.createTenantA2AAgent({
        agentId: 'agente-2',
        name: 'Agente',
        walletAddress: '0x' + '1'.repeat(40),
        capabilities: ['hermes.tasks.write'],
      }),
    ).rejects.toThrow('PERMISSION_DENIED');
  });
});
