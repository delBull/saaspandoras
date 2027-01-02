import { describe, expect, it, vi, beforeEach } from 'vitest';

const resolveCoreUserMock = vi.fn();
const insertValuesMock = vi.fn();
const insertOnConflictMock = vi.fn();
const insertReturningMock = vi.fn();

vi.mock('@/lib/pbox/ledger', () => ({
  resolveCoreUser: (...args: unknown[]) => resolveCoreUserMock(...args),
}));

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      insert: () => ({
        values: (values: unknown) => {
          insertValuesMock(values);
          return {
            onConflictDoNothing: (opts: unknown) => {
              insertOnConflictMock(opts);
              return { returning: () => insertReturningMock() };
            },
          };
        },
      }),
      select: () => ({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([]),
          }),
        }),
      }),
    },
  };
});

import { createNotification, NOTIFICATION_PREF_TAG_PREFIX } from '../index';

const WALLET = '0x084F1b08B1b8e75a337849166dfAFd3421C5de10';

describe('createNotification', () => {
  beforeEach(() => {
    resolveCoreUserMock.mockReset();
    insertValuesMock.mockReset();
    insertOnConflictMock.mockReset();
    insertReturningMock.mockReset();
    resolveCoreUserMock.mockResolvedValue({ id: 'user-1', walletAddress: WALLET, tags: [] });
  });

  it('persiste la notificación in-app con dedupeKey y devuelve id', async () => {
    insertReturningMock.mockResolvedValue([{ id: 'notif-1' }]);
    const res = await createNotification({
      wallet: WALLET,
      category: 'marketplace',
      type: 'artifact_minted',
      title: 'Artefacto emitido',
      body: 'Se emitió 1 artefacto.',
      deepLink: '/marketplace/daos/snarai',
      dedupeKey: 'artifact_minted:0xabc',
      data: { txHash: '0xabc' },
    });
    expect(res).toEqual({ id: 'notif-1' });
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        category: 'marketplace',
        type: 'artifact_minted',
        title: 'Artefacto emitido',
        dedupeKey: 'artifact_minted:0xabc',
      }),
    );
    expect(insertOnConflictMock).toHaveBeenCalledWith({
      target: expect.any(Array),
    });
  });

  it('marca duplicado si el dedupeKey ya existía', async () => {
    insertReturningMock.mockResolvedValue([]);
    const res = await createNotification({
      wallet: WALLET,
      category: 'governance',
      type: 'proposal_created',
      title: 'Propuesta',
      body: 'Nueva propuesta',
      dedupeKey: 'gov:1',
    });
    expect(res).toEqual({ id: null, skipped: 'DUPLICATE' });
  });

  it('respeta preferencia in-app desactivada para la categoría', async () => {
    const prefs = {
      inApp: { governance: true, marketplace: false, wallet: true, rewards: true, security: true, legal: true },
      push: { governance: true, marketplace: true, wallet: true, rewards: true, security: true, legal: true },
    };
    resolveCoreUserMock.mockResolvedValue({
      id: 'user-1',
      walletAddress: WALLET,
      tags: [`${NOTIFICATION_PREF_TAG_PREFIX}${JSON.stringify(prefs)}`],
    });
    const res = await createNotification({
      wallet: WALLET,
      category: 'marketplace',
      type: 'artifact_minted',
      title: 'Artefacto emitido',
      body: 'Se emitió 1 artefacto.',
    });
    expect(res).toEqual({ id: null, skipped: 'PREF_DISABLED' });
    expect(insertValuesMock).not.toHaveBeenCalled();
  });

  it('no falla si el usuario no existe en Core', async () => {
    resolveCoreUserMock.mockResolvedValue(null);
    const res = await createNotification({
      wallet: WALLET,
      category: 'wallet',
      type: 'pbox_claim_queued',
      title: 'Reclamo',
      body: 'En cola',
    });
    expect(res).toEqual({ id: null, skipped: 'USER_NOT_FOUND' });
  });
});
