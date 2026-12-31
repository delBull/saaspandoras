import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

import { POST } from '../route';

describe('POST /api/v1/me/hermes/chat', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
  });

  it('rechaza sin sesión verificada (401) sin llamar Hermes', async () => {
    const res = await POST(
      new Request('http://localhost/api/v1/me/hermes/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: '¿Qué es PBOX?' }),
      }),
    );
    expect(res.status).toBe(401);
  });
});
