import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tenantChannelService, verifySmtpConnection } from '@saasfly/hermes-core';
import { resolveEmailIdentity } from '@/lib/email/identity';
import {
  connectTenantChannel,
  listTenantChannelsState,
  migrateLegacyChannelFromEnv,
  revokeTenantChannel,
  rotateTenantChannel,
  verifyTenantChannel,
} from '../tenant-channels';

vi.mock('@/lib/email/identity', () => ({
  resolveEmailIdentity: vi.fn(),
}));

vi.mock('@saasfly/hermes-core', () => ({
  tenantChannelService: {
    listChannels: vi.fn(),
    connectChannel: vi.fn(),
    revokeChannel: vi.fn(),
    getChannel: vi.fn(),
    rotateChannel: vi.fn(),
    getDecryptedCredentialsForServer: vi.fn(),
    markChannelConnected: vi.fn(),
    markChannelNeedsReauth: vi.fn(),
    listLegacyChannelsForMigration: vi.fn(),
    attachEncryptedCredentialToLegacyChannel: vi.fn(),
  },
  verifySmtpConnection: vi.fn(),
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
    (verifySmtpConnection as any).mockResolvedValue(undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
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

  it('conecta newsletter verificando la API key contra Resend y devuelve DTO sanitizado', async () => {
    (global.fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [] }),
    });
    (tenantChannelService.connectChannel as any).mockResolvedValue({
      ...baseDto,
      channel: 'newsletter',
      accountHandle: 'news@example.com',
    });
    const result = await connectTenantChannel({
      canonicalOrgId: 'org-uuid',
      actorId: 'actor',
      channel: 'newsletter',
      accountName: 'Lista',
      accountHandle: 'news@example.com',
      credentials: { apiKey: 're_1234567890' },
    });
    expect(result.channel).toBe('newsletter');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.resend.com/domains',
      expect.objectContaining({ headers: { Authorization: 'Bearer re_1234567890' } }),
    );
    expect(tenantChannelService.connectChannel).toHaveBeenCalledWith(
      'org-uuid',
      'actor',
      expect.objectContaining({ channel: 'newsletter', credentials: { apiKey: 're_1234567890' } }),
    );
  });

  it('conecta newsletter por SMTP tras verificar handshake+AUTH y guarda credencial SMTP', async () => {
    (tenantChannelService.connectChannel as any).mockResolvedValue({
      ...baseDto,
      channel: 'newsletter',
      accountHandle: 'news@snarai.mx',
    });
    const result = await connectTenantChannel({
      canonicalOrgId: 'org-uuid',
      actorId: 'actor',
      channel: 'newsletter',
      accountName: 'Lista S-Narai',
      accountHandle: 'news@snarai.mx',
      credentials: {
        provider: 'smtp',
        host: 'smtp.snarai.mx',
        port: 587,
        secure: false,
        username: 'news@snarai.mx',
        password: 'secreto-smtp',
        fromEmail: 'news@snarai.mx',
        fromName: "S'Narai",
      },
    });
    expect(result.channel).toBe('newsletter');
    expect(verifySmtpConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'smtp',
        host: 'smtp.snarai.mx',
        port: 587,
        secure: false,
        username: 'news@snarai.mx',
        fromEmail: 'news@snarai.mx',
      }),
      expect.objectContaining({ timeoutMs: 8000 }),
    );
    expect(global.fetch).not.toHaveBeenCalled();
    expect(tenantChannelService.connectChannel).toHaveBeenCalledWith(
      'org-uuid',
      'actor',
      expect.objectContaining({
        channel: 'newsletter',
        credentials: expect.objectContaining({
          provider: 'smtp',
          host: 'smtp.snarai.mx',
          port: 587,
          secure: false,
          username: 'news@snarai.mx',
          password: 'secreto-smtp',
          fromEmail: 'news@snarai.mx',
        }),
      }),
    );
  });

  it('rechaza SMTP con credenciales inválidas sin guardar y exige fromEmail', async () => {
    (verifySmtpConnection as any).mockRejectedValue(
      Object.assign(new Error('Credenciales SMTP rechazadas.'), { code: 'INVALID_CREDENTIALS' }),
    );
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'newsletter',
        accountName: 'Lista',
        accountHandle: 'news@snarai.mx',
        credentials: {
          provider: 'smtp',
          host: 'smtp.snarai.mx',
          port: 587,
          secure: false,
          username: 'news@snarai.mx',
          password: 'mala',
          fromEmail: 'news@snarai.mx',
        },
      }),
    ).rejects.toThrow('INVALID_CREDENTIALS');
    expect(tenantChannelService.connectChannel).not.toHaveBeenCalled();

    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'newsletter',
        accountName: 'Lista',
        accountHandle: 'news@snarai.mx',
        credentials: {
          provider: 'smtp',
          host: 'smtp.snarai.mx',
          port: 587,
          username: 'news@snarai.mx',
          password: 'secreto',
          fromEmail: 'no-es-correo',
        },
      }),
    ).rejects.toThrow('VALIDATION_ERROR');
  });

  it('conecta Newsletter de plataforma usando emailIdentity verificado sin guardar llave', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_platform_key_123');
    (resolveEmailIdentity as any).mockResolvedValue({
      from: "S'Narai <snarai@pandoras.finance>",
      address: 'snarai@pandoras.finance',
      fromName: "S'Narai",
      replyTo: null,
      domain: 'pandoras.finance',
      source: 'tenant',
      status: 'VERIFIED',
    });
    (global.fetch as any).mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [] }) });
    (tenantChannelService.connectChannel as any).mockResolvedValue({
      ...baseDto,
      channel: 'newsletter',
      accountHandle: 'snarai@pandoras.finance',
    });

    const result = await connectTenantChannel({
      canonicalOrgId: 'org-uuid',
      actorId: 'actor',
      tenantSlug: 'snarai',
      channel: 'newsletter',
      accountName: "S'Narai Newsletter",
      accountHandle: 'snarai@pandoras.finance',
      credentials: { provider: 'platform_resend' },
    });

    expect(result.channel).toBe('newsletter');
    expect(tenantChannelService.connectChannel).toHaveBeenCalledWith(
      'org-uuid',
      'actor',
      expect.objectContaining({
        credentials: expect.objectContaining({
          provider: 'platform_resend',
          fromEmail: 'snarai@pandoras.finance',
        }),
        metadata: expect.objectContaining({
          provider: 'platform_resend',
          fromEmail: 'snarai@pandoras.finance',
        }),
      }),
    );
    expect(JSON.stringify((tenantChannelService.connectChannel as any).mock.calls[0])).not.toContain(
      're_platform_key_123',
    );

    (resolveEmailIdentity as any).mockResolvedValueOnce({
      status: 'NOT_CONFIGURED',
      source: 'platform',
      note: 'sin emailIdentity',
    });
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        tenantSlug: 'otro',
        channel: 'newsletter',
        accountName: 'Otro',
        accountHandle: 'news@otro.com',
        credentials: { provider: 'platform_resend' },
      }),
    ).rejects.toThrow('VALIDATION_ERROR');
  });

  it('rechaza una API key de Newsletter inválida (Resend 401) sin guardarla', async () => {
    (global.fetch as any).mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'API key is invalid' }),
    });
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'newsletter',
        accountName: 'Lista',
        accountHandle: 'news@example.com',
        credentials: { apiKey: 're_invalid_key' },
      }),
    ).rejects.toThrow('INVALID_CREDENTIALS');
    expect(tenantChannelService.connectChannel).not.toHaveBeenCalled();
  });

  it('falla cerrado si Resend no responde al verificar Newsletter', async () => {
    (global.fetch as any).mockRejectedValue(new Error('network'));
    await expect(
      connectTenantChannel({
        canonicalOrgId: 'org-uuid',
        actorId: 'actor',
        channel: 'newsletter',
        accountName: 'Lista',
        accountHandle: 'news@example.com',
        credentials: { apiKey: 're_1234567890' },
      }),
    ).rejects.toThrow('PROVIDER_UNAVAILABLE');
    expect(tenantChannelService.connectChannel).not.toHaveBeenCalled();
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

  it('rota credenciales verificando primero contra el proveedor', async () => {
    (tenantChannelService.getChannel as any).mockResolvedValue({
      ...baseDto,
      id: 'int-ig',
      channel: 'instagram',
      accountHandle: '@snarai',
    });
    (global.fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: '17841400000000001' }),
    });
    (tenantChannelService.rotateChannel as any).mockResolvedValue({
      ...baseDto,
      id: 'int-ig-new',
      channel: 'instagram',
      status: 'CONNECTED',
      accountHandle: '@snarai',
    });

    const rotated = await rotateTenantChannel({
      canonicalOrgId: 'org-uuid',
      integrationId: 'int-ig',
      actorId: 'actor',
      credentials: { igUserId: '17841400000000001', accessToken: 'IGAA-token-largo-de-prueba' },
    });

    expect(rotated.id).toBe('int-ig-new');
    expect(tenantChannelService.rotateChannel).toHaveBeenCalledWith(
      'org-uuid',
      'int-ig',
      'actor',
      expect.objectContaining({
        credentials: { igUserId: '17841400000000001', accessToken: 'IGAA-token-largo-de-prueba' },
        accountName: 'Canal',
        accountHandle: '@snarai',
      }),
    );
  });

  it('no rota un canal inexistente para el tenant', async () => {
    (tenantChannelService.getChannel as any).mockResolvedValue(null);
    await expect(
      rotateTenantChannel({
        canonicalOrgId: 'org-uuid',
        integrationId: 'int-missing',
        actorId: 'actor',
        credentials: { apiKey: 're_1234567890' },
      }),
    ).rejects.toThrow('NOT_FOUND');
    expect(tenantChannelService.rotateChannel).not.toHaveBeenCalled();
  });

  it('verifica un canal válido y lo marca CONNECTED', async () => {
    (tenantChannelService.getDecryptedCredentialsForServer as any).mockResolvedValue({
      channel: { ...baseDto, id: 'ch-1', channel: 'telegram' },
      credentials: { botToken: '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', chatId: '-100123' },
    });
    (global.fetch as any).mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });
    (tenantChannelService.markChannelConnected as any).mockResolvedValue({
      ...baseDto,
      status: 'CONNECTED',
    });

    const result = await verifyTenantChannel({ canonicalOrgId: 'org-uuid', integrationId: 'ch-1' });
    expect(result.ok).toBe(true);
    expect(result.channel.status).toBe('CONNECTED');
    expect(tenantChannelService.markChannelConnected).toHaveBeenCalledWith('org-uuid', 'ch-1');
    expect(tenantChannelService.markChannelNeedsReauth).not.toHaveBeenCalled();
  });

  it('verifica un canal Newsletter SMTP guardado usando handshake+AUTH', async () => {
    (tenantChannelService.getDecryptedCredentialsForServer as any).mockResolvedValue({
      channel: { ...baseDto, id: 'ch-smtp', channel: 'newsletter' },
      credentials: {
        provider: 'smtp',
        host: 'smtp.snarai.mx',
        port: 465,
        secure: true,
        username: 'news@snarai.mx',
        password: 'secreto-smtp',
        fromEmail: 'news@snarai.mx',
      },
    });
    (tenantChannelService.markChannelConnected as any).mockResolvedValue({
      ...baseDto,
      id: 'ch-smtp',
      channel: 'newsletter',
      status: 'CONNECTED',
    });

    const result = await verifyTenantChannel({ canonicalOrgId: 'org-uuid', integrationId: 'ch-smtp' });
    expect(result.ok).toBe(true);
    expect(verifySmtpConnection).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'smtp', host: 'smtp.snarai.mx', secure: true }),
      expect.any(Object),
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('marca NEEDS_REAUTH cuando el proveedor rechaza la credencial', async () => {
    (tenantChannelService.getDecryptedCredentialsForServer as any).mockResolvedValue({
      channel: { ...baseDto, id: 'ch-1', channel: 'telegram' },
      credentials: { botToken: '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', chatId: '-100123' },
    });
    (global.fetch as any).mockResolvedValue({ ok: false, status: 401, json: async () => ({ ok: false }) });
    (tenantChannelService.markChannelNeedsReauth as any).mockResolvedValue({
      ...baseDto,
      status: 'NEEDS_REAUTH',
    });

    const result = await verifyTenantChannel({ canonicalOrgId: 'org-uuid', integrationId: 'ch-1' });
    expect(result.ok).toBe(false);
    expect(result.channel.status).toBe('NEEDS_REAUTH');
    expect(result.detail).toContain('INVALID_CREDENTIALS');
    expect(tenantChannelService.markChannelNeedsReauth).toHaveBeenCalledWith(
      'org-uuid',
      'ch-1',
      expect.stringContaining('INVALID_CREDENTIALS'),
    );
    expect(tenantChannelService.markChannelConnected).not.toHaveBeenCalled();
  });

  it('migra la fila legada de S-Narai desde env al vault tras verificar contra Instagram', async () => {
    vi.stubEnv('META_IG_ACCESS_TOKEN_SNARAI', 'IGAA-token-env-largo-de-prueba');
    vi.stubEnv('META_IG_USER_ID_SNARAI', '17841400000000001');
    (tenantChannelService.getChannel as any).mockResolvedValue({
      ...baseDto,
      id: 'tsi_snarai_instagram',
      channel: 'instagram',
      accountHandle: 'snaraibucerias',
    });
    (global.fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: '17841400000000001' }),
    });
    (tenantChannelService.attachEncryptedCredentialToLegacyChannel as any).mockResolvedValue({
      ...baseDto,
      id: 'tsi_snarai_instagram',
      channel: 'instagram',
      status: 'CONNECTED',
      credentialFingerprint: 'vaultfp',
    });

    const result = await migrateLegacyChannelFromEnv({
      canonicalOrgId: '9079ecf5-2162-4078-bddf-66b607e2d32f',
      tenantSlug: 'snarai',
      integrationId: 'tsi_snarai_instagram',
      channel: 'instagram',
      metadata: { igUserId: '17841400000000001', apiBase: 'https://graph.instagram.com/v21.0' },
    });

    expect(result.migrated).toBe(true);
    expect(result.channel?.credentialFingerprint).toBe('vaultfp');
    expect(tenantChannelService.attachEncryptedCredentialToLegacyChannel).toHaveBeenCalledWith(
      '9079ecf5-2162-4078-bddf-66b607e2d32f',
      'tsi_snarai_instagram',
      'system_env_migration',
      expect.objectContaining({
        igUserId: '17841400000000001',
        accessToken: 'IGAA-token-env-largo-de-prueba',
      }),
    );
  });

  it('no migra si falta el token de entorno o el proveedor rechaza', async () => {
    (tenantChannelService.getChannel as any).mockResolvedValue({
      ...baseDto,
      id: 'tsi_snarai_instagram',
      channel: 'instagram',
      status: 'CONNECTED',
    });
    vi.stubEnv('META_IG_ACCESS_TOKEN_SNARAI', '');
    const missing = await migrateLegacyChannelFromEnv({
      canonicalOrgId: '9079ecf5-2162-4078-bddf-66b607e2d32f',
      tenantSlug: 'snarai',
      integrationId: 'tsi_snarai_instagram',
      channel: 'instagram',
      metadata: { igUserId: '17841400000000001' },
    });
    expect(missing).toMatchObject({ migrated: false, reason: 'ENV_NOT_CONFIGURED' });

    vi.stubEnv('META_IG_ACCESS_TOKEN_SNARAI', 'IGAA-token-env-largo-de-prueba');
    (global.fetch as any).mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Invalid OAuth access token', code: 190 } }),
    });
    const rejected = await migrateLegacyChannelFromEnv({
      canonicalOrgId: '9079ecf5-2162-4078-bddf-66b607e2d32f',
      tenantSlug: 'snarai',
      integrationId: 'tsi_snarai_instagram',
      channel: 'instagram',
      metadata: { igUserId: '17841400000000001' },
    });
    expect(rejected.migrated).toBe(false);
    expect(rejected.reason).toContain('INVALID_CREDENTIALS');
    expect(tenantChannelService.attachEncryptedCredentialToLegacyChannel).not.toHaveBeenCalled();
  });

  it('no degrada el estado si el proveedor está caído al verificar', async () => {
    (tenantChannelService.getDecryptedCredentialsForServer as any).mockResolvedValue({
      channel: { ...baseDto, id: 'ch-1', channel: 'telegram' },
      credentials: { botToken: '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', chatId: '-100123' },
    });
    (global.fetch as any).mockRejectedValue(new Error('network'));

    await expect(
      verifyTenantChannel({ canonicalOrgId: 'org-uuid', integrationId: 'ch-1' }),
    ).rejects.toThrow('PROVIDER_UNAVAILABLE');
    expect(tenantChannelService.markChannelNeedsReauth).not.toHaveBeenCalled();
  });
});
