/**
 * 🧪 `/api/access-requests` — el lead va al proyecto de plataforma resuelto por
 * slug, y un fallo de inserción **no** se disfraza de éxito.
 *
 * Antes la ruta clavaba `GENESIS_PROJECT_ID = 1`. Ese id no existe en la base
 * real (`projects` tiene `pandoras` = 148, `snarai` = 17, …), así que la FK
 * rechazaba la fila y el `catch` no bloqueante dejaba que la API respondiera
 * `success: true` sin haber guardado nada.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  platformProject: { id: 148, slug: 'pandoras', title: 'Pandoras Growth OS', discordWebhookUrl: null } as
    | { id: number; slug: string; title: string; discordWebhookUrl: string | null }
    | null,
  resolveThrows: false,
  growthThrows: false,
};

vi.mock('@/lib/marketing/platform-project', () => ({
  PLATFORM_PROJECT_SLUG: 'pandoras',
  resolvePlatformProject: vi.fn(async () => {
    if (state.resolveThrows) throw new Error('db down');
    return state.platformProject;
  }),
  resetPlatformProjectCache: vi.fn(),
}));

vi.mock('@/lib/marketing/growth-engine/engine-service', () => ({
  processGrowthEvent: vi.fn(async () => {
    if (state.growthThrows) throw new Error('lead insert rejected by FK');
    return undefined;
  }),
}));

type Row = Record<string, unknown>;

const insertedLeads: Row[] = [];
const insertedAccess: Row[] = [];

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();

  const db = {
    query: {
      accessRequests: { findFirst: vi.fn(async () => null) },
      marketingIdentities: { findFirst: vi.fn(async () => ({ id: 'identity-1' })) },
      marketingLeads: { findFirst: vi.fn(async () => null) },
    },
    insert: vi.fn((table: unknown) => ({
      values: (values: Row) => {
        if (table === actual.marketingLeads) insertedLeads.push(values);
        if (table === actual.accessRequests) insertedAccess.push(values);
        return { returning: async () => [{ id: 'lead-new-1', ...values }] };
      },
    })),
    update: vi.fn(() => ({ set: () => ({ where: async () => undefined }) })),
  };

  return {
    ...actual,
    db,
    normalizeLeadSource: () => 'waitlist',
    recordMissingLeadSource: vi.fn(async () => undefined),
  };
});

const { POST } = await import('../route');

function request(body: Row) {
  return new Request('http://localhost:3000/api/access-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  insertedLeads.length = 0;
  insertedAccess.length = 0;
  state.platformProject = {
    id: 148,
    slug: 'pandoras',
    title: 'Pandoras Growth OS',
    discordWebhookUrl: null,
  };
  state.resolveThrows = false;
  state.growthThrows = false;
});

describe('/api/access-requests — proyecto de plataforma', () => {
  it('con proyecto existente inserta el lead en ese proyecto (id resuelto, no 1)', async () => {
    const res = await POST(request({ email: 'Founder@Example.com', source: 'access_page' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(insertedLeads).toHaveLength(1);
    expect(insertedLeads[0]).toMatchObject({ projectId: 148, email: 'founder@example.com' });
  });

  it('sin proyecto de plataforma devuelve un error explícito y no escribe nada', async () => {
    state.platformProject = null;

    const res = await POST(request({ email: 'founder@example.com' }));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toMatchObject({ success: false, error: 'PLATFORM_PROJECT_NOT_RESOLVED' });
    expect(insertedLeads).toHaveLength(0);
    expect(insertedAccess).toHaveLength(0);
  });

  it('si la resolución del proyecto falla por base de datos, lo dice (no lo confunde con "no existe")', async () => {
    state.resolveThrows = true;

    const res = await POST(request({ email: 'founder@example.com' }));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe('PLATFORM_PROJECT_UNAVAILABLE');
  });

  it('un fallo del evento de Growth no invalida el lead ya guardado (reporta growthSync FAILED)', async () => {
    state.growthThrows = true;

    const res = await POST(request({ email: 'founder@example.com' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, growthSync: 'FAILED' });
    expect(insertedLeads).toHaveLength(1);
  });
});
