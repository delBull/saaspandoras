import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

import { POST } from '../route';

describe('POST /api/v1/me/account/delete', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
  });

  it('rechaza sin sesión verificada (401)', async () => {
    const res = await POST(
      new Request('http://localhost/api/v1/me/account/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it('rechaza sin confirmación explícita (400)', async () => {
    getAuthMock.mockResolvedValue({
      isVerified: true,
      session: { address: '0xABCDEFabcdefABCDEFabcdefABCDEFabcdefABCD' },
    });
    const res = await POST(
      new Request('http://localhost/api/v1/me/account/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      }),
    );
    expect(res.status).toBe(400);
  });
});
