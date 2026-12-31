import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();
const requestPboxClaimMock = vi.fn();
const resolveCoreUserMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

vi.mock('@/lib/pbox/ledger', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/pbox/ledger')>();
  return {
    ...actual,
    requestPboxClaim: (...args: unknown[]) => requestPboxClaimMock(...args),
    resolveCoreUser: (...args: unknown[]) => resolveCoreUserMock(...args),
  };
});

import { POST } from '../route';

describe('POST /api/v1/me/pbox/claim', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    requestPboxClaimMock.mockReset();
    resolveCoreUserMock.mockReset();
  });

  it('rechaza sin sesión verificada (401) sin encolar claim', async () => {
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
    const res = await POST(new Request('http://localhost/api/v1/me/pbox/claim', { method: 'POST' }));
    expect(res.status).toBe(401);
    expect(requestPboxClaimMock).not.toHaveBeenCalled();
  });

  it('usa la wallet de la sesión (no del body) y encola el claim (202)', async () => {
    getAuthMock.mockResolvedValue({
      isVerified: true,
      session: { address: '0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD' },
    });
    resolveCoreUserMock.mockResolvedValue({ id: 'u1' });
    requestPboxClaimMock.mockResolvedValue({
      claim: {
        id: 'c1',
        amount: 3,
        status: 'PENDING',
        txHash: null,
        error: null,
        createdAt: '2026-12-31T00:00:00.000Z',
        updatedAt: '2026-12-31T00:00:00.000Z',
        confirmedAt: null,
      },
      balance: { totalEarned: 3, reserved: 3, claimed: 0, available: 0 },
    });
    const res = await POST(
      new Request('http://localhost/api/v1/me/pbox/claim', {
        method: 'POST',
        body: JSON.stringify({ walletAddress: '0x1111111111111111111111111111111111111111' }),
      }),
    );
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.claimId).toBe('c1');
    expect(requestPboxClaimMock).toHaveBeenCalledWith({
      userId: 'u1',
      walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      source: 'agora_web',
    });
  });
});
