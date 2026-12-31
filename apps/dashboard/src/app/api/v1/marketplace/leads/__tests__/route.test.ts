import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { selectMock } = vi.hoisted(() => ({ selectMock: vi.fn() }));

vi.mock('@saasfly/db-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@saasfly/db-core')>();
  return {
    ...actual,
    db: {
      select: selectMock,
      insert: vi.fn(),
      update: vi.fn(),
    },
  };
});

vi.mock('@/app/api/v1/public/email-consent/route', () => ({
  POST: vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })),
}));

import { POST } from '../route';

function req(body: unknown) {
  return new NextRequest('http://localhost/api/v1/marketplace/leads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '10.0.0.1',
    },
    body: JSON.stringify(body),
  });
}

const validBody = {
  listingSlug: 'snarai',
  name: 'Ana',
  email: 'ana@example.com',
  consent: true,
};

describe('POST /api/v1/marketplace/leads · captura consentida', () => {
  beforeEach(() => {
    selectMock.mockReset();
  });

  it('rechaza payload inválido sin consentimiento (400)', async () => {
    const res = await POST(req({ ...validBody, consent: false }));
    expect(res.status).toBe(400);
  });

  it('no crea lead si el listing no está publicado o es privado/demo (404)', async () => {
    selectMock.mockReturnValueOnce({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: 'l1', slug: 'pandoras', tenantSlug: 'pandoras', projectId: 1, status: 'PUBLISHED' }],
        }),
      }),
    });
    const res = await POST(req(validBody));
    expect(res.status).toBe(404);
  });

  it('honeypot responde ok sin tocar DB', async () => {
    const res = await POST(req({ ...validBody, website_url: 'spam.com' }));
    expect(res.status).toBe(200);
    expect(selectMock).not.toHaveBeenCalled();
  });
});
