import { beforeEach, describe, expect, it, vi } from 'vitest';

const ORG = '9079ecf5-2162-4078-bddf-66b607e2d32f';
const OTHER_ORG = '11111111-2222-4333-8444-555555555555';

let existingRow: any = null;
let inserts: any[] = [];
let updates: Array<{ set: any }> = [];
let findFirstImpl: any = async () => existingRow;
let decryptImpl: any = async () => ({
  channel: 'instagram',
  credentials: { igUserId: '17841400000000001', accessToken: 'token-largo-de-prueba' },
});

vi.mock('@saasfly/db-core', () => {
  const tx = {
    update: () => ({
      set: (set: any) => ({
        where: () => ({
          returning: async () => {
            updates.push({ set });
            return existingRow ? [{ id: existingRow.id }] : [];
          },
        }),
      }),
    }),
    insert: () => ({
      values: async (row: any) => {
        inserts.push(row);
      },
    }),
  };
  return {
    db: {
      transaction: async (fn: any) => fn(tx),
      update: () => ({
        set: (set: any) => ({
          where: async () => {
            updates.push({ set });
          },
        }),
      }),
      query: {
        tenantSocialIntegrations: {
          findFirst: (...args: any[]) => findFirstImpl(...args),
          findMany: async () => [],
        },
      },
    },
    and: (...args: any[]) => args,
    eq: (...args: any[]) => args,
    ne: (...args: any[]) => args,
    desc: (...args: any[]) => args,
    isNotNull: (...args: any[]) => args,
    isNull: (...args: any[]) => args,
  };
});

vi.mock('@saasfly/db-core/schema', () => ({
  tenantSocialIntegrations: { id: 'id', tenantId: 'tenant_id', channel: 'channel', status: 'status' },
}));

vi.mock('../channel-vault.service', () => ({
  channelVaultAdapter: {
    encryptCredentials: vi.fn(async (orgId: string, integrationId: string, channel: string) => ({
      encryptedArtifact: { artifactId: `${channel}_${integrationId}`, orgId, payload: 'cifrado' },
      credentialFingerprint: 'rotatedfingerprint',
    })),
    decryptCredentials: (...args: any[]) => decryptImpl(...args),
  },
}));

vi.mock('../../runtime/security-audit-logger', () => ({
  SecurityAuditLogger: { logEvent: vi.fn(async () => ({ id: 'audit' })) },
}));

import { tenantChannelService } from '../tenant-channel.service';

function instagramRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'int-old',
    tenantId: ORG,
    channel: 'instagram',
    accountName: "S'Narai · Instagram",
    accountHandle: '@snarai',
    status: 'CONNECTED',
    supportedCapabilities: ['text', 'image'],
    encryptedPayload: { artifact: 'old-ciphertext' },
    credentialFingerprint: 'oldfingerprint',
    metadata: { igUserId: '17841400000000001', source: 'portal' },
    lastVerifiedAt: new Date('2026-12-20T10:00:00Z'),
    revokedAt: null,
    revokedBy: null,
    createdAt: new Date('2026-12-20T10:00:00Z'),
    updatedAt: new Date('2026-12-20T10:00:00Z'),
    ...overrides,
  };
}

beforeEach(() => {
  existingRow = null;
  inserts = [];
  updates = [];
  findFirstImpl = async () => existingRow;
  decryptImpl = async () => ({
    channel: 'instagram',
    credentials: { igUserId: '17841400000000001', accessToken: 'token-largo-de-prueba' },
  });
  vi.clearAllMocks();
});

describe('canales · rotación atómica y NEEDS_REAUTH', () => {
  it('rota: revoca la anterior con payload en null e inserta la nueva CONNECTED', async () => {
    existingRow = instagramRow();

    const dto = await tenantChannelService.rotateChannel(ORG, 'int-old', 'actor_owner', {
      credentials: { igUserId: '17841400000000002', accessToken: 'token-nuevo-largo-de-prueba' },
    });

    expect(dto.id).not.toBe('int-old');
    expect(dto.status).toBe('CONNECTED');
    expect(dto.channel).toBe('instagram');
    expect(dto.credentialFingerprint).toBe('rotatedfingerprint');
    expect((dto.metadata as any).igUserId).toBe('17841400000000002');
    expect(JSON.stringify(dto)).not.toContain('token-nuevo');

    // Update de revocación con destrucción criptográfica
    expect(updates.some((u) => u.set.status === 'REVOKED' && u.set.encryptedPayload === null)).toBe(true);
    expect(inserts).toHaveLength(1);
    expect(inserts[0].tenantId).toBe(ORG);
    expect(inserts[0].status).toBe('CONNECTED');
    expect(inserts[0].encryptedPayload).toBeTruthy();
  });

  it('no permite rotar un canal de otro tenant ni uno REVOKED', async () => {
    existingRow = null;
    await expect(
      tenantChannelService.rotateChannel(OTHER_ORG, 'int-old', 'actor', {
        credentials: { igUserId: '17841400000000002', accessToken: 'token-nuevo-largo' },
      }),
    ).rejects.toThrow(/not found for tenant/i);

    existingRow = instagramRow({ status: 'REVOKED', encryptedPayload: null });
    await expect(
      tenantChannelService.rotateChannel(ORG, 'int-old', 'actor', {
        credentials: { igUserId: '17841400000000002', accessToken: 'token-nuevo-largo' },
      }),
    ).rejects.toThrow(/REVOKED/i);
    expect(inserts).toHaveLength(0);
  });

  it('marca NEEDS_REAUTH sin destruir el payload y conserva metadata', async () => {
    existingRow = instagramRow();

    const dto = await tenantChannelService.markChannelNeedsReauth(ORG, 'int-old', 'HTTP 401');

    expect(dto.status).toBe('NEEDS_REAUTH');
    expect((dto.metadata as any).needsReauthReason).toBe('HTTP 401');
    expect((dto.metadata as any).source).toBe('portal');
    const update = updates.at(-1);
    expect(update?.set.status).toBe('NEEDS_REAUTH');
    expect(update?.set.encryptedPayload).toBeUndefined();
  });

  it('marca CONNECTED al verificar y limpia la marca de reconexión', async () => {
    existingRow = instagramRow({
      status: 'NEEDS_REAUTH',
      metadata: {
        igUserId: '17841400000000001',
        needsReauthAt: '2026-12-26T00:00:00.000Z',
        needsReauthReason: 'HTTP 401',
      },
    });

    const dto = await tenantChannelService.markChannelConnected(ORG, 'int-old');

    expect(dto.status).toBe('CONNECTED');
    expect((dto.metadata as any).needsReauthAt).toBeUndefined();
    expect((dto.metadata as any).needsReauthReason).toBeUndefined();
    expect(dto.lastVerifiedAt).toBeTruthy();
  });

  it('migra una fila legada sin payload al vault conservando id y metadata', async () => {
    existingRow = instagramRow({
      id: 'tsi_snarai_instagram',
      encryptedPayload: null,
      credentialFingerprint: 'legacyfp',
      metadata: { igUserId: '17841400000000001', source: 'manual-registration' },
    });

    const dto = await tenantChannelService.attachEncryptedCredentialToLegacyChannel(
      ORG,
      'tsi_snarai_instagram',
      'system_env_migration',
      { igUserId: '17841400000000001', accessToken: 'token-env-largo-de-prueba' },
    );

    expect(dto.id).toBe('tsi_snarai_instagram');
    expect(dto.status).toBe('CONNECTED');
    expect(dto.credentialFingerprint).toBe('rotatedfingerprint');
    expect((dto.metadata as any).credentialSource).toBe('vault');
    expect((dto.metadata as any).source).toBe('manual-registration');
    const update = updates.at(-1);
    expect(update?.set.encryptedPayload).toBeTruthy();
    expect(update?.set.lastVerifiedAt).toBeInstanceOf(Date);
  });

  it('no sobrescribe una fila que ya está cifrada (idempotente)', async () => {
    existingRow = instagramRow({
      id: 'tsi_already_vault',
      encryptedPayload: { artifact: 'existing' },
      credentialFingerprint: 'existingfp',
    });
    const dto = await tenantChannelService.attachEncryptedCredentialToLegacyChannel(
      ORG,
      'tsi_already_vault',
      'system_env_migration',
      { igUserId: '17841400000000001', accessToken: 'token-env-largo-de-prueba' },
    );
    expect(dto.credentialFingerprint).toBe('existingfp');
    expect(updates).toHaveLength(0);
  });

  it('exige ownership y payload cifrado para descifrar server-side', async () => {
    existingRow = instagramRow({ encryptedPayload: null });
    await expect(
      tenantChannelService.getDecryptedCredentialsForServer(ORG, 'int-old'),
    ).rejects.toThrow(/no encrypted credentials/i);

    existingRow = null;
    await expect(
      tenantChannelService.getDecryptedCredentialsForServer(OTHER_ORG, 'int-old'),
    ).rejects.toThrow(/not found for tenant/i);
  });
});
