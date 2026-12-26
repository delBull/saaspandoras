import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tenantChannelService } from '@saasfly/hermes-core';
import {
  connectTenantChannel,
  listTenantChannelsState,
  revokeTenantChannel,
} from '../tenant-channels';

vi.mock('@saasfly/hermes-core', () => ({
  tenantChannelService: {
    listChannels: vi.fn(),
    connectChannel: vi.fn(),
    revokeChannel: vi.fn(),
  },
}));

const baseDto = {
  id: 'ch-1',
  channel: 'telegram',
  accountName: 'Canal',
  accountHandle: '@canal',
  status: 'CONNECTED',
  supportedCapabilities: ['text'],
  credentialFingerprint: 'abcd1234',
  metadata: {},
  lastVerifiedAt: '2026-12-26T10:00:00.000Z',
  createdAt: '2026-12-26T10:00:00.000Z',
  revokedAt: null,
};

describe('Canales sociales del tenant', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lista canales sanitizados y excluye revocados', async () => {
    (tenantChannelService.listChannels as any).mockResolvedValue({
      channels: [baseDto, { ...baseDto, id: 'ch-2', status: 'REVOKED' }],
      catalog: [
        {
          channel: 'telegram',
          displayName: 'Telegram',
          description: 'tg',
          defaultCapabilities: ['text'],
          connectionType: 'DIRECT_SECRET',
        },
      ],
    });
    const state = await listTenantChannelsState('org-uuid');
    expect(state.channels).toHaveLength(1);
    expect(state.channels[0]?.id).toBe('ch-1');
    expect(tenantChannelService.listChannels).toHaveBeenCalledWith('org-uuid');
  });

  it('rechaza Telegram si getMe falla y no guarda credenciales', async () => {
    (global.fetch as any).mockResolvedValue({ ok: false, status: 401, json: async () => ({ ok: false }) });
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'telegram',
        accountName: 'Canal',
        accountHandle: '@canal',
        credentials: { botToken: '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', chatId: '-100123' },
      }),
    ).rejects.toThrow('INVALID_CREDENTIALS');
    expect(tenantChannelService.connectChannel).not.toHaveBeenCalled();
  });

  it('conecta newsletter y devuelve DTO sanitizado', async () => {
    (tenantChannelService.connectChannel as any).mockResolvedValue({ ...baseDto, channel: 'newsletter' });
    const result = await connectTenantChannel({
      canonicalOrgId: 'org-uuid',
      actorId: 'actor',
      channel: 'newsletter',
      accountName: 'Lista',
      accountHandle: 'news@example.com',
      credentials: { apiKey: 're_1234567890' },
    });
    expect(result.channel).toBe('newsletter');
    expect(tenantChannelService.connectChannel).toHaveBeenCalledWith(
      'org-uuid',
      'actor',
      expect.objectContaining({ channel: 'newsletter', credentials: { apiKey: 're_1234567890' } }),
    );
  });

  it('rechaza canales no soportados en esta fase (X) y valida integrationId', async () => {
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'x',
        accountName: 'X',
        accountHandle: '@x',
        credentials: {},
      }),
    ).rejects.toThrow('VALIDATION_ERROR');
    await expect(
      revokeTenantChannel({ canonicalOrgId: 'org-uuid', integrationId: 'bad id!', actorId: 'actor' }),
    ).rejects.toThrow('VALIDATION_ERROR');
    expect(tenantChannelService.revokeChannel).not.toHaveBeenCalled();
  });
});
