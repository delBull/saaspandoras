import { describe, expect, it, vi, beforeEach } from 'vitest';

const listingsWhereMock = vi.fn();
const projectWhereMock = vi.fn();
const proposalsWhereMock = vi.fn();
const proposalsOrderMock = vi.fn();
let selectCall = 0;

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: vi.fn(() => {
        selectCall += 1;
        if (selectCall === 1) {
          return { from: () => ({ where: listingsWhereMock }) };
        }
        if (selectCall === 2) {
          return { from: () => ({ where: projectWhereMock }) };
        }
        return {
          from: () => ({
            where: proposalsWhereMock,
          }),
        };
      }),
    },
  };
});

import { GET } from '../route';

// Ajuste: la tercera query encadena .where().orderBy().limit()
beforeEach(() => {
  selectCall = 0;
  listingsWhereMock.mockReset();
  projectWhereMock.mockReset();
  proposalsWhereMock.mockReset();
  proposalsOrderMock.mockReset();
  proposalsWhereMock.mockReturnValue({ orderBy: proposalsOrderMock });
  proposalsOrderMock.mockReturnValue({ limit: vi.fn().mockResolvedValue([]) });
});

describe('GET /api/v1/agora/governance', () => {
  it('expone sólo espacios/propuestas de tenants con listing PUBLISHED', async () => {
    listingsWhereMock.mockResolvedValue([
      { slug: 'snarai', tenantSlug: 'snarai', status: 'PUBLISHED', projectId: 17 },
      { slug: 'pandoras', tenantSlug: 'pandoras', status: 'PUBLISHED', projectId: 148 },
    ]);
    projectWhereMock.mockResolvedValue([
      { id: 17, slug: 'snarai', title: "S'Narai", logoUrl: null, governorContractAddress: '0x9F753EB3DC20E6cfF0F552658F5b1E3d51C2Db9b', chainId: 8453 },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.spaces).toHaveLength(1);
    expect(body.spaces[0].projectSlug).toBe('snarai');
    expect(body.proposals).toEqual([]);
  });

  it('si la DB falla responde 503 fail-closed', async () => {
    listingsWhereMock.mockRejectedValue(new Error('db down'));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.spaces).toEqual([]);
    expect(body.proposals).toEqual([]);
  });
});
