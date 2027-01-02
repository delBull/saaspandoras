import { describe, expect, it, vi, beforeEach } from 'vitest';

const getAuthMock = vi.fn();

vi.mock('@saasfly/auth-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/auth-sdk')>();
  return { ...actual, getAuth: (...args: unknown[]) => getAuthMock(...args) };
});

import { GET } from '../route';
import { POST as markAllRead } from '../read-all/route';
import { PATCH as markOneRead } from '../[id]/read/route';
import { GET as getPrefs, PATCH as patchPrefs } from '../../notification-preferences/route';

describe('/api/v1/me/notifications auth', () => {
  beforeEach(() => {
    getAuthMock.mockReset();
    getAuthMock.mockResolvedValue({ isVerified: false, session: { address: null } });
  });

  it('GET sin sesión responde 401', async () => {
    const res = await GET(new Request('http://localhost/api/v1/me/notifications'));
    expect(res.status).toBe(401);
  });

  it('read-all sin sesión responde 401', async () => {
    const res = await markAllRead(
      new Request('http://localhost/api/v1/me/notifications/read-all', { method: 'POST' }),
    );
    expect(res.status).toBe(401);
  });

  it('marcar una notificación sin sesión responde 401', async () => {
    const res = await markOneRead(
      new Request('http://localhost/api/v1/me/notifications/11111111-1111-4111-8111-111111111111/read', {
        method: 'PATCH',
      }),
      { params: Promise.resolve({ id: '11111111-1111-4111-8111-111111111111' }) },
    );
    expect(res.status).toBe(401);
  });

  it('preferencias sin sesión responden 401 en GET y PATCH', async () => {
    const getRes = await getPrefs(new Request('http://localhost/api/v1/me/notification-preferences'));
    expect(getRes.status).toBe(401);
    const patchRes = await patchPrefs(
      new Request('http://localhost/api/v1/me/notification-preferences', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ inApp: { marketplace: false } }),
      }),
    );
    expect(patchRes.status).toBe(401);
  });
});
