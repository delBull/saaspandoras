import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const requireNexusAdmin = vi.fn(async () => true);
const getNexusAuthContext = vi.fn(async () => ({
  collaboratorId: 7,
  email: 'admin@example.com',
  wallet: null,
}));

vi.mock('@saasfly/db', () => ({ db: { insert: vi.fn() } }));
vi.mock('@saasfly/db/schema', () => ({ nexusAuditEvents: 'nexus_audit_events' }));
vi.mock('@saasfly/shared', () => ({
  getNexusAuthContext: (...args: any[]) => (getNexusAuthContext as any)(...args),
}));
vi.mock('@saasfly/hermes-core/src/nexus/collaborators-service', () => ({
  requireNexusAdmin: (...args: any[]) => (requireNexusAdmin as any)(...args),
}));
vi.mock('@/lib/content/x-publisher', () => ({ ensureXPosts: vi.fn() }));
vi.mock('@/lib/content/facebook-publisher', () => ({ ensureFacebookPosts: vi.fn() }));
vi.mock('@/lib/governance/autonomy', () => ({
  normalizeOrgSlug: (value: string) => String(value || '').trim().toLowerCase().replace(/^org_/, ''),
}));

const { POST } = await import('../route');

function post(body: unknown) {
  return POST(
    new NextRequest('http://localhost/api/v1/admin/content/approve-batch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  requireNexusAdmin.mockResolvedValue(true);
});

describe('POST /api/v1/admin/content/approve-batch · ámbito', () => {
  it('rechaza aprobar contenido de un tenant distinto de pandoras', async () => {
    const res = await post({
      org: 'snarai',
      platform: 'ig',
      decision: 'APPROVE',
      ids: ['00000000-0000-0000-0000-000000000001'],
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'ADMIN_SCOPE_ONLY_PANDORAS' });
  });

  it('exige admin de plataforma antes de validar el cuerpo', async () => {
    requireNexusAdmin.mockResolvedValueOnce(false);
    const res = await post({ org: 'pandoras', platform: 'ig', decision: 'APPROVE', ids: [] });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'FORBIDDEN' });
  });
});
