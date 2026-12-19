import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { HermesExperienceProvisionerService } from '@saasfly/hermes-core';
import { registerVerticalLead } from '@/lib/marketing/vertical-leads';

vi.mock('@saasfly/hermes-core', () => ({
  HermesExperienceProvisionerService: {
    provision: vi.fn(),
  },
}));

vi.mock('@saasfly/shared', () => ({
  consumePortalToken: vi.fn(async () => ({ sessionToken: 'session-token' })),
}));

vi.mock('@/lib/marketing/vertical-leads', () => ({
  registerVerticalLead: vi.fn(),
}));

function createRequest(body: unknown): NextRequest {
  return new NextRequest('https://dash.pandoras.finance/api/v1/hermes/experience/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const provisioned = {
  projectId: 501,
  projectSlug: 'trial-acme',
  organizationId: 'org_trial-acme',
  trialEndsAt: '2026-12-21T00:00:00.000Z',
  grantedMediaCredits: 100,
  message: 'ok',
  portalToken: '',
};

describe('POST /api/v1/hermes/experience/start', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (HermesExperienceProvisionerService.provision as any).mockResolvedValue(provisioned);
    (registerVerticalLead as any).mockResolvedValue({
      ok: true,
      leadId: 'lead-trial-1',
      projectId: 148,
      projectSlug: 'pandoras',
      emailConsent: 'REGISTERED',
    });
  });

  it('registers the trial lead in pandoras CRM with vertical tags and explicit consent', async () => {
    const res = await POST(
      createRequest({
        companyName: 'Acme SA',
        email: 'ana@acme.com',
        industry: 'Real Estate',
        consent: true,
      }),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.leadCaptured).toBe(true);
    expect(data.leadId).toBe('lead-trial-1');
    expect(data.emailConsent).toBe('REGISTERED');

    expect(registerVerticalLead).toHaveBeenCalledTimes(1);
    const input = (registerVerticalLead as any).mock.calls[0][0];
    expect(input).toMatchObject({
      vertical: 'hermes',
      name: 'Acme SA',
      email: 'ana@acme.com',
      companyName: 'Acme SA',
      source: 'landing_hermes',
      consent: true,
      productFamily: 'GROWTH_OS',
      product: 'HERMES',
    });
    expect(input.tags).toEqual(expect.arrayContaining(['HERMES', 'GROWTH', 'TRIAL_72H', 'ONBOARDING']));
    expect(input.metadata.trialProjectSlug).toBe('trial-acme');
  });

  it('does not fabricate consent when the user did not opt in, but still captures the lead', async () => {
    (registerVerticalLead as any).mockResolvedValueOnce({
      ok: true,
      leadId: 'lead-trial-2',
      projectId: 148,
      projectSlug: 'pandoras',
      emailConsent: 'SKIPPED',
    });

    const res = await POST(
      createRequest({
        companyName: 'Acme SA',
        email: 'ana@acme.com',
        consent: false,
      }),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.emailConsent).toBe('SKIPPED');
    expect((registerVerticalLead as any).mock.calls[0][0].consent).toBe(false);
  });

  it('keeps trial provisioning successful and reports explicitly if CRM capture fails', async () => {
    (registerVerticalLead as any).mockResolvedValueOnce({
      ok: false,
      error: 'LEAD_REGISTER_FAILED_500',
    });

    const res = await POST(
      createRequest({
        companyName: 'Acme SA',
        email: 'ana@acme.com',
        consent: true,
      }),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.leadCaptured).toBe(false);
    expect(data.leadId).toBeNull();
  });
});
