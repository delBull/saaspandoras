import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();
const getPboxStatusMock = vi.fn();
const resolveCoreUserMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

vi.mock('@/lib/pbox/ledger', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/pbox/ledger')>();
  return {
    ...actual,
    getPboxStatus: (...args: unknown[]) => getPboxStatusMock(...args),
    resolveCoreUser: (...args: unknown[]) => resolveCoreUserMock(...args),
  };
});

import { GET } from '../route';

describe('GET /api/v1/me/pbox/summary', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    getPboxStatusMock.mockReset();
    resolveCoreUserMock.mockReset();
  });

  it('rechaza sin sesión verificada (401) sin tocar el ledger', async () => {
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
    const res = await GET(new Request('http://localhost/api/v1/me/pbox/summary'));
    expect(res.status).toBe(401);
    expect(getPboxStatusMock).not.toHaveBeenCalled();
  });

  it('usa la wallet de la sesión verificada y devuelve saldo/claims', async () => {
    getAuthMock.mockResolvedValue({
      isVerified: true,
      session: { address: '0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD' },
    });
    resolveCoreUserMock.mockResolvedValue({ id: 'u1' });
    getPboxStatusMock.mockResolvedValue({
      walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      balance: { totalEarned: 5, reserved: 0, claimed: 0, available: 5 },
      claims: [],
      configured: true,
    });
    const res = await GET(new Request('http://localhost/api/v1/me/pbox/summary'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.balance.available).toBe(5);
    expect(getPboxStatusMock).toHaveBeenCalledWith({
      walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      includeClaims: true,
    });
  });
});
