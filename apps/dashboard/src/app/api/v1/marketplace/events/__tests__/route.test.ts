import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const limitMock = vi.fn();
const valuesMock = vi.fn();

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: vi.fn(() => ({
        from: () => ({
          where: () => ({ limit: limitMock }),
        }),
      })),
      insert: vi.fn(() => ({ values: valuesMock })),
    },
  };
});

import { POST } from '../route';

const publishedListing = {
  id: 'l1',
  slug: 'snarai',
  tenantSlug: 'snarai',
  title: "S'Narai",
  description: 'Descripción real del tenant',
  category: 'RWA_REAL_ESTATE',
  screenshots: [],
  platforms: ['web'],
  links: {},
  cta: {},
  badges: [],
  featured: false,
  status: 'PUBLISHED',
  version: 1,
};

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/v1/marketplace/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/v1/marketplace/events', () => {
  beforeEach(() => {
    limitMock.mockReset();
    valuesMock.mockReset();
    valuesMock.mockResolvedValue(undefined);
  });

  it('registra view anónima de un listing PUBLISHED (202)', async () => {
    limitMock.mockResolvedValue([publishedListing]);
    const res = await POST(makeRequest({ listingSlug: 'snarai', eventType: 'view', channel: 'mobile' }));
    expect(res.status).toBe(202);
    expect(valuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        listingId: 'l1',
        listingSlug: 'snarai',
        eventType: 'view',
        channel: 'mobile',
      }),
    );
  });

  it('rechaza listings no publicados/privados (404) sin escribir', async () => {
    limitMock.mockResolvedValue([{ ...publishedListing, slug: 'pandoras', status: 'PUBLISHED' }]);
    const res = await POST(makeRequest({ listingSlug: 'pandoras', eventType: 'view' }));
    expect(res.status).toBe(404);
    expect(valuesMock).not.toHaveBeenCalled();
  });

  it('rechaza input inválido (400)', async () => {
    const res = await POST(makeRequest({ listingSlug: 'snarai', eventType: 'hack' }));
    expect(res.status).toBe(400);
  });
});
