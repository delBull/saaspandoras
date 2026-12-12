/**
 * 🧪 `/api/projects/utility-application` — el lead de la postulación va al
 * proyecto de plataforma resuelto por slug.
 *
 * La ruta clavaba `GENESIS_PROJECT_ID = 1`; ese id no existe, la FK rechazaba el
 * lead y el `catch` del bloque en background lo escondía, así que la postulación
 * se creaba sin lead y sin rastro. Sin proyecto de plataforma, la petición falla
 * antes de crear nada.
 */

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  platformProject: { id: 148, slug: 'pandoras', title: 'Pandoras Growth OS', discordWebhookUrl: null } as
    | { id: number; slug: string; title: string; discordWebhookUrl: string | null }
    | null,
};

const afterCallbacks: Array<() => Promise<void>> = [];
const insertedLeads: Array<Record<string, unknown>> = [];
const insertedProjects: Array<Record<string, unknown>> = [];
let fakeDb: Record<string, unknown> | null = null;

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return {
    ...actual,
    after: (cb: () => Promise<void>) => {
      afterCallbacks.push(cb);
    },
  };
});

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

vi.mock('@saasfly/auth-sdk', () => ({ getAuth: async () => ({ session: null }) }));

vi.mock('@/lib/marketing/platform-project', () => ({
  PLATFORM_PROJECT_SLUG: 'pandoras',
  resolvePlatformProject: vi.fn(async () => state.platformProject),
  resetPlatformProjectCache: vi.fn(),
}));

vi.mock('@/lib/marketing/growth-engine/engine-service', () => ({
  processGrowthEvent: vi.fn(async () => undefined),
}));

vi.mock('@/lib/integrations/webhook-service', () => ({
  WebhookService: { queueEvent: vi.fn(async () => undefined) },
}));

vi.mock('@/lib/notifications', () => ({
  notifyNewApplication: vi.fn(async () => true),
  ensureNotificationServiceConfigured: vi.fn(),
}));

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();

  const db = {
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => [] }) }),
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        if (table === actual.marketingLeads) insertedLeads.push(values);
        if (table === actual.projects) insertedProjects.push(values);
        return { returning: async () => [{ id: 900, ...values }] };
      },
    }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
    query: {
      marketingIdentities: { findFirst: async () => null },
      marketingLeads: { findFirst: async () => null },
      integrationClients: { findMany: async () => [] },
    },
  };

  fakeDb = db;

  return {
    ...actual,
    db,
    withRetry: async (fn: () => Promise<unknown>) => fn(),
    normalizeLeadSource: () => 'utility_application',
    recordMissingLeadSource: vi.fn(async () => undefined),
  };
});

// La ruta importa `db` de `@saasfly/db` (en Next resuelve a db-core por tsconfig).
// El getter entrega el mismo doble que `@saasfly/db-core`.
vi.mock('@saasfly/db', () => {
  const mod: Record<string, unknown> = {};
  Object.defineProperty(mod, 'db', { enumerable: true, get: () => fakeDb });
  return mod;
});

const { POST } = await import('../route');

function request(body: Record<string, unknown>) {
  return new NextRequest('http://localhost:3000/api/projects/utility-application', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const validBody = {
  title: 'Proyecto de plataforma',
  description: 'Descripción',
  businessCategory: 'tech_startup',
  applicantEmail: 'Founder@Example.com',
  applicantName: 'Founder',
};

async function runAfterCallbacks() {
  for (const cb of afterCallbacks) await cb();
}

beforeEach(() => {
  afterCallbacks.length = 0;
  insertedLeads.length = 0;
  insertedProjects.length = 0;
  state.platformProject = {
    id: 148,
    slug: 'pandoras',
    title: 'Pandoras Growth OS',
    discordWebhookUrl: null,
  };
});

describe('/api/projects/utility-application — proyecto de plataforma', () => {
  it('crea el lead en el proyecto resuelto (148), no en un id fijo', async () => {
    const res = await POST(request(validBody));
    expect(res.status).toBe(200);

    await runAfterCallbacks();

    expect(insertedProjects).toHaveLength(1);
    expect(insertedLeads).toHaveLength(1);
    expect(insertedLeads[0]).toMatchObject({ projectId: 148, email: 'founder@example.com' });
  });

  it('sin proyecto de plataforma devuelve error controlado y no crea el proyecto', async () => {
    state.platformProject = null;

    const res = await POST(request(validBody));
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe('PLATFORM_PROJECT_NOT_RESOLVED');
    expect(insertedProjects).toHaveLength(0);
    expect(afterCallbacks).toHaveLength(0);
  });
});
