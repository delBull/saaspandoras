import { describe, expect, it, vi, beforeEach } from 'vitest';

const orderByMock = vi.fn();

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: vi.fn(() => ({
        from: () => ({
          where: () => ({ orderBy: orderByMock }),
        }),
      })),
    },
  };
});

import { GET } from '../route';

const baseRow = {
  id: 'l1',
  slug: 'snarai',
  tenantSlug: 'snarai',
  title: "S'Narai",
  tagline: 'Activos reales',
  description: 'Descripción real del tenant',
  category: 'RWA_REAL_ESTATE',
  iconUrl: null,
  coverUrl: null,
  screenshots: [],
  platforms: ['web'],
  links: { web: 'https://snarai.aztecaz.xyz' },
  cta: { label: 'Visitar Portal', mode: 'OPEN_APP' },
  badges: ['TENANT_AUTHENTICATED'],
  featured: false,
  status: 'PUBLISHED',
  version: 1,
  updatedAt: new Date('2026-12-31T00:00:00Z'),
};

describe('GET /api/v1/marketplace/listings', () => {
  beforeEach(() => {
    orderByMock.mockReset();
  });

  it('filtra defensa en profundidad: nunca expone pandoras/demo/test aunque estén PUBLISHED', async () => {
    orderByMock.mockResolvedValue([
      baseRow,
      { ...baseRow, id: 'l2', slug: 'pandoras', tenantSlug: 'pandoras', title: 'Pandoras' },
      { ...baseRow, id: 'l3', slug: 'demo-celeste', tenantSlug: 'demo-celeste', title: 'Demo' },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(1);
    expect(body.items.map((i: any) => i.slug)).toEqual(['snarai']);
  });

  it('si la DB falla responde 503 fail-closed, sin fabricar catálogo vacío como éxito', async () => {
    orderByMock.mockRejectedValue(new Error('db down'));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toBe('SERVICE_UNAVAILABLE');
    expect(body.items).toEqual([]);
  });
});
