import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

let portalError: Error | null = null;
let portalContext: any;
const setApproval = vi.fn();

vi.mock('@/lib/portal/resolve-portal-context', () => ({
  resolvePortalContext: vi.fn(async () => {
    if (portalError) throw portalError;
    return portalContext;
  }),
}));

vi.mock('@/lib/content/publications', () => ({
  setApproval: (...args: any[]) => setApproval(...args),
}));

const { POST } = await import('../route');

function makeContext(overrides: { slug?: string; permissions?: string[] } = {}) {
  const slug = overrides.slug ?? 'snarai';
  return {
    tenant: {
      actorId: 'actor_owner_1',
      sessionId: 'sess_1',
      organizationId: 'org-uuid',
      organizationSlug: slug,
      role: 'owner',
      permissions: overrides.permissions ?? ['organization.read', 'growth.content'],
    },
    organization: {
      id: 'org-uuid',
      slug,
      name: "S'Narai",
      logoUrl: null,
      projectId: 17,
      activeProduct: 'HERMES',
    },
  };
}

function post(body: unknown, slug = 'snarai') {
  return POST(
    new NextRequest(`http://localhost/api/v1/portal/${slug}/content/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ organizationSlug: slug }) },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  portalError = null;
  portalContext = makeContext();
  setApproval.mockResolvedValue({ series: 'S01', approved: true });
});

describe('POST /api/v1/portal/[organizationSlug]/content/approve', () => {
  it('autoriza con la sesión del portal y usa el slug autoritativo, no el body', async () => {
    const res = await post({ series: 'S01', approved: true, orgId: 'pandoras' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
    expect(setApproval).toHaveBeenCalledWith('snarai', 'S01', true, 'portal:actor_owner_1');
  });

  it('rechaza sin permiso growth.content y no toca la base', async () => {
    portalContext = makeContext({ permissions: ['organization.read', 'growth.analytics'] });
    const res = await post({ series: 'S01', approved: true });
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('FORBIDDEN_PERMISSION');
    expect(setApproval).not.toHaveBeenCalled();
  });

  it('rechaza si la sesión es de otra organización', async () => {
    portalContext = makeContext({ slug: 'pandoras' });
    const res = await post({ series: 'S01', approved: true }, 'snarai');
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('ORG_MISMATCH');
    expect(setApproval).not.toHaveBeenCalled();
  });

  it('sin sesión de portal responde 401', async () => {
    portalError = new Error('PORTAL_AUTH_REQUIRED');
    const res = await post({ series: 'S01', approved: true });
    expect(res.status).toBe(401);
    expect(setApproval).not.toHaveBeenCalled();
  });

  it('valida el cuerpo y devuelve 404 si la pieza no existe en el tenant', async () => {
    expect((await post({ series: '', approved: true })).status).toBe(400);
    expect((await post({ series: 'S01', approved: 'yes' })).status).toBe(400);
    setApproval.mockResolvedValueOnce(null);
    const res = await post({ series: 'NOPE', approved: false });
    expect(res.status).toBe(404);
  });
});
