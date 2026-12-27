import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listVerifiableChannels = vi.fn();
const listLegacyChannelsForMigration = vi.fn();
const verifyTenantChannel = vi.fn();
const migrateLegacyChannelsFromEnv = vi.fn();
const provisionPlatformNewsletterChannels = vi.fn();

vi.mock('@saasfly/hermes-core', () => ({
  tenantChannelService: {
    listVerifiableChannels: (...args: any[]) => listVerifiableChannels(...args),
    listLegacyChannelsForMigration: (...args: any[]) => listLegacyChannelsForMigration(...args),
  },
}));

vi.mock('@/lib/platform/tenant-channels', () => ({
  verifyTenantChannel: (...args: any[]) => verifyTenantChannel(...args),
  migrateLegacyChannelsFromEnv: (...args: any[]) => migrateLegacyChannelsFromEnv(...args),
  provisionPlatformNewsletterChannels: (...args: any[]) => provisionPlatformNewsletterChannels(...args),
}));

import { GET } from '../route';

function request(url = 'https://dash.pandoras.finance/api/cron/channel-health', auth?: string) {
  return new Request(url, {
    headers: auth ? { authorization: auth } : {},
  });
}

describe('cron channel-health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', 'cron-secret-test');
    listLegacyChannelsForMigration.mockResolvedValue([]);
    migrateLegacyChannelsFromEnv.mockResolvedValue([]);
    provisionPlatformNewsletterChannels.mockResolvedValue([]);
    listVerifiableChannels.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('responde 503 si falta CRON_SECRET', async () => {
    vi.stubEnv('CRON_SECRET', '');
    const res = await GET(request());
    expect(res.status).toBe(503);
  });

  it('responde 401 sin Bearer correcto', async () => {
    const res = await GET(request(undefined, 'Bearer otroke'));
    expect(res.status).toBe(401);
    expect(listVerifiableChannels).not.toHaveBeenCalled();
  });

  it('dry run lista canales sin llamar al proveedor', async () => {
    listVerifiableChannels.mockResolvedValue([
      { id: 'ch-1', tenantId: 'org-1', channel: 'telegram' },
    ]);
    const res = await GET(
      request('https://dash.pandoras.finance/api/cron/channel-health?dry=1', 'Bearer cron-secret-test'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      dryRun: true,
      checked: 1,
      results: [{ id: 'ch-1', channel: 'telegram', result: 'SKIPPED_DRY' }],
    });
    expect(verifyTenantChannel).not.toHaveBeenCalled();
  });

  it('clasifica verified, needsReauth y unavailable sin romper la corrida', async () => {
    listVerifiableChannels.mockResolvedValue([
      { id: 'ch-1', tenantId: 'org-1', channel: 'telegram' },
      { id: 'ch-2', tenantId: 'org-2', channel: 'instagram' },
      { id: 'ch-3', tenantId: 'org-3', channel: 'newsletter' },
    ]);
    verifyTenantChannel
      .mockResolvedValueOnce({ ok: true, channel: { id: 'ch-1', status: 'CONNECTED' } })
      .mockResolvedValueOnce({ ok: false, channel: { id: 'ch-2', status: 'NEEDS_REAUTH' } })
      .mockRejectedValueOnce(new Error('PROVIDER_UNAVAILABLE'));

    const res = await GET(request(undefined, 'Bearer cron-secret-test'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      dryRun: false,
      checked: 3,
      verified: 1,
      needsReauth: 1,
      unavailable: 1,
    });
    expect(verifyTenantChannel).toHaveBeenNthCalledWith(1, {
      canonicalOrgId: 'org-1',
      integrationId: 'ch-1',
    });
  });

  it('migra filas legadas desde env en la corrida real y reporta el conteo', async () => {
    migrateLegacyChannelsFromEnv.mockResolvedValue([
      {
        integrationId: 'tsi_snarai_instagram',
        channel: 'instagram',
        tenantSlug: 'snarai',
        migrated: true,
      },
    ]);
    const res = await GET(request(undefined, 'Bearer cron-secret-test'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      legacyMigrated: 1,
      legacy: [{ integrationId: 'tsi_snarai_instagram', migrated: true }],
    });
  });
});
