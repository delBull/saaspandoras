import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

import { GET, POST, DELETE } from '../route';

describe('/api/v1/me/push/devices auth', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
  });

  it('GET sin sesión verificada responde 401', async () => {
    const res = await GET(new Request('http://localhost/api/v1/me/push/devices'));
    expect(res.status).toBe(401);
  });

  it('POST sin sesión verificada responde 401', async () => {
    const res = await POST(
      new Request('http://localhost/api/v1/me/push/devices', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', platform: 'ios' }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it('DELETE sin sesión verificada responde 401', async () => {
    const res = await DELETE(
      new Request('http://localhost/api/v1/me/push/devices?token=ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', {
        method: 'DELETE',
      }),
    );
    expect(res.status).toBe(401);
  });
});
