import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

const { provisionTenant, getAuth } = vi.hoisted(() => ({
  provisionTenant: vi.fn(async () => ({
    success: true,
    isIdempotentReplay: false,
    organizationSlug: 'test',
  })),
  getAuth: vi.fn(async () => ({ isVerified: true, session: { address: '0x1234567890123456789012345678901234567890' } })),
}));

vi.mock('@saasfly/auth-sdk', () => ({ getAuth }));
vi.mock('@saasfly/shared', () => ({
  tenantProvisioningService: {
    isValidWalletAddress: (value: string) => /^0x[a-fA-F0-9]{40}$/.test(value),
    provisionTenant,
  },
}));

function createRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/v1/internal/onboarding/provision', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/v1/internal/onboarding/provision', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects PANDORAS_RWA with 422 RWA_DUE_DILIGENCE_ONLY before provisioning', async () => {
    const res = await POST(
      createRequest({
        organization: { name: 'RWA Co', slug: 'rwa-co' },
        products: ['PANDORAS_RWA'],
      }),
    );

    expect(res.status).toBe(422);
    const data = await res.json();
    expect(data.error).toBe('RWA_DUE_DILIGENCE_ONLY');
    expect(data.message).toContain('/es/rwa/aplicar');
    expect(provisionTenant).not.toHaveBeenCalled();
  });

  it('still provisions Hermes + Growth', async () => {
    const res = await POST(
      createRequest({
        organization: { name: 'Trial Co', slug: 'trial-co' },
        products: ['HERMES', 'GROWTH_OS'],
      }),
    );

    expect(res.status).toBe(201);
    expect(provisionTenant).toHaveBeenCalledTimes(1);
  });
});
