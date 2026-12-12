/**
 * 🧪 Fast-lane — el merge de metadata no puede borrar el guard de idempotencia.
 *
 * Defecto: en la rama de lead existente la ruta hacía `metadata: insertValues.metadata`,
 * un **reemplazo** completo. Eso destruía `metadata.growth.executedActions`, que es
 * el único dedupe de `NOTIFY_TEAM` en `growth-engine/actions.ts`: el siguiente
 * evento del mismo lead volvía a notificar.
 *
 * El test falla si se vuelve a escribir la metadata sin mezclar.
 */

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const setPayloads: Array<Record<string, unknown>> = [];

vi.mock('@saasfly/shared', () => ({
  withSecurity: (handler: unknown) => handler,
  apiRateLimiter: {},
}));

vi.mock('@/lib/marketing/identity-service', () => ({
  IdentityService: { getIdentityHash: () => 'hash-abc' },
}));

vi.mock('@/lib/marketing/growth-engine/engine-service', () => ({
  processGrowthEvent: vi.fn(async () => ({ success: true })),
}));

vi.mock('@saasfly/db', () => {
  const returning = vi.fn(async () => [{ id: 'lead-uuid-1' }]);
  const where = vi.fn(() => ({ returning }));
  const set = vi.fn((payload: Record<string, unknown>) => {
    setPayloads.push(payload);
    return { where };
  });
  return {
    db: {
      query: {
        projects: {
          findFirst: vi.fn(async () => ({
            id: 17,
            slug: 'snarai',
            legalConfig: {},
          })),
        },
        marketingLeads: {
          findFirst: vi.fn(async () => ({
            id: 'lead-uuid-1',
            metadata: {
              keep: 'valor-previo',
              growth: {
                state: 'AWARE',
                executedActions: { NOTIFY_TEAM: 1765000000000 },
                history: [],
              },
            },
          })),
        },
        users: { findFirst: vi.fn(async () => null) },
        purchases: { findFirst: vi.fn(async () => null) },
      },
      update: vi.fn(() => ({ set })),
      insert: vi.fn(() => ({ values: vi.fn(() => ({ returning: vi.fn(async () => []) })) })),
    },
  };
});

const { POST } = await import('../route');

function request(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/v1/external-commerce/17/fast-lane', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  setPayloads.length = 0;
});

describe('fast-lane — idempotencia de la metadata', () => {
  it('conserva growth.executedActions al volver a capturar el mismo lead', async () => {
    const res = await POST(
      request({ email: 'ana@example.com', name: 'Ana', amount: '1500', tier: 'full' }),
      { params: Promise.resolve({ projectId: '17' }) },
    );

    expect(res.status).toBe(200);
    expect(setPayloads).toHaveLength(1);

    const metadata = setPayloads[0]!.metadata as Record<string, any>;

    // La marca de idempotencia sobrevive...
    expect(metadata.growth.executedActions.NOTIFY_TEAM).toBe(1765000000000);
    // ...y el patch de fast-lane sí se aplica.
    expect(metadata.fastLane).toBe(true);
    expect(metadata.amountTarget).toBe(1500);
    // Sin perder claves anteriores que no son de fast-lane.
    expect(metadata.keep).toBe('valor-previo');
  });
});
