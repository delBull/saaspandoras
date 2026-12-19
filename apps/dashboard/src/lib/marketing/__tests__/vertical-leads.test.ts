import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolvePlatformProject } from '../platform-project';
import { registerVerticalLead } from '../vertical-leads';

vi.mock('../platform-project', () => ({
  PLATFORM_PROJECT_SLUG: 'pandoras',
  resolvePlatformProject: vi.fn(),
}));

const { registerRouteMock, emailConsentRouteMock } = vi.hoisted(() => ({
  registerRouteMock: vi.fn(),
  emailConsentRouteMock: vi.fn(),
}));

vi.mock('@/app/api/v1/marketing/leads/register/route', () => ({
  POST: registerRouteMock,
}));

vi.mock('@/app/api/v1/public/email-consent/route', () => ({
  POST: emailConsentRouteMock,
}));

const platformProject = {
  id: 148,
  slug: 'pandoras',
  title: "Pandora's Growth OS",
  discordWebhookUrl: null,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

interface CapturedRequest {
  body: Record<string, any>;
  headers: Headers;
}

const registerRequests: CapturedRequest[] = [];
const consentRequests: CapturedRequest[] = [];

function captureRoute(responseBody: unknown, status = 200) {
  return async (req: Request) => {
    const body = (await req.json().catch(() => ({}))) as Record<string, any>;
    const target = req.url.includes('/email-consent') ? consentRequests : registerRequests;
    target.push({ body, headers: req.headers });
    return jsonResponse(responseBody, status);
  };
}

describe('registerVerticalLead', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registerRequests.length = 0;
    consentRequests.length = 0;
    (resolvePlatformProject as any).mockResolvedValue(platformProject);
    registerRouteMock.mockImplementation(
      captureRoute({ success: true, id: 'lead-1', alreadyRegistered: false }),
    );
    emailConsentRouteMock.mockImplementation(
      captureRoute({ ok: true, attribution: 'NONE', lead: 'REGISTERED' }),
    );
  });

  it('VL-01: registra en el proyecto de plataforma por slug, con vertical/tags y sin consentimiento no llama email-consent', async () => {
    const result = await registerVerticalLead({
      vertical: 'rwa',
      name: 'Ana RWA',
      email: 'Ana@Example.com',
      phoneNumber: '+52 322 137 4392',
      companyName: 'Activo Real SA',
      source: 'landing_rwa',
      origin: 'https://pandoras.finance/es/rwa/aplicar',
      tags: ['DUE_DILIGENCE'],
      metadata: { assetType: 'Inmueble en operación' },
      internalBaseUrl: 'https://dash.pandoras.finance',
    });

    expect(result).toEqual({
      ok: true,
      leadId: 'lead-1',
      alreadyRegistered: false,
      projectId: 148,
      projectSlug: 'pandoras',
      emailConsent: 'SKIPPED',
    });
    expect(registerRouteMock).toHaveBeenCalledTimes(1);
    expect(emailConsentRouteMock).not.toHaveBeenCalled();
    const captured = registerRequests[0]!;
    expect(captured.headers.get('origin')).toBe('https://pandoras.finance');
    expect(captured.body.projectId).toBe('pandoras');
    expect(captured.body.scope).toBe('b2b');
    expect(captured.body.consent).toBe(false);
    expect(captured.body.email).toBe('ana@example.com');
    expect(captured.body.phoneNumber).toBe('+523221374392');
    expect(captured.body.metadata.vertical).toBe('rwa');
    expect(captured.body.metadata.tags).toEqual(['DUE_DILIGENCE', 'RWA']);
    expect(captured.body.metadata.company).toBe('Activo Real SA');
    expect(captured.body.metadata.source).toBe('landing_rwa');
  });

  it('VL-02: con consentimiento explícito registra email-consent con la fuente para la secuencia y reenvía IP/UA', async () => {
    const result = await registerVerticalLead({
      vertical: 'hermes',
      name: 'Luis Trial',
      email: 'luis@example.com',
      companyName: 'Trial Co',
      source: 'landing_hermes',
      consent: true,
      tags: ['TRIAL_72H'],
      clientIp: '203.0.113.10',
      userAgent: 'Mozilla/5.0 Test',
      internalBaseUrl: 'http://localhost:3000',
    });

    expect(result.ok).toBe(true);
    expect(result.emailConsent).toBe('REGISTERED');
    expect(emailConsentRouteMock).toHaveBeenCalledTimes(1);
    expect(registerRequests[0]!.headers.get('x-forwarded-for')).toBe('203.0.113.10');
    const consent = consentRequests[0]!;
    expect(consent.headers.get('x-forwarded-for')).toBe('203.0.113.10');
    expect(consent.headers.get('user-agent')).toBe('Mozilla/5.0 Test');
    expect(consent.body).toMatchObject({
      org: 'pandoras',
      email: 'luis@example.com',
      source: 'landing_hermes',
    });
  });

  it('VL-03: si falla el registro devuelve error explícito y no intenta consentimiento', async () => {
    registerRouteMock.mockImplementationOnce(captureRoute({ error: 'boom' }, 500));

    const result = await registerVerticalLead({
      vertical: 'growth',
      name: 'Pedro',
      email: 'pedro@example.com',
      source: 'landing_growth',
      consent: true,
      internalBaseUrl: 'https://dash.pandoras.finance',
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe('boom');
    expect(emailConsentRouteMock).not.toHaveBeenCalled();
  });

  it('VL-04: si el correo de consentimiento falla, el lead queda registrado y se reporta FAILED', async () => {
    registerRouteMock.mockImplementationOnce(captureRoute({ success: true, id: 'lead-3' }));
    emailConsentRouteMock.mockImplementationOnce(captureRoute({ ok: false }, 500));

    const result = await registerVerticalLead({
      vertical: 'hermes',
      name: 'Ana',
      email: 'ana@example.com',
      source: 'landing_hermes',
      consent: true,
      internalBaseUrl: 'https://dash.pandoras.finance',
    });

    expect(result.ok).toBe(true);
    expect(result.leadId).toBe('lead-3');
    expect(result.emailConsent).toBe('FAILED');
  });

  it('VL-05: sin proyecto de plataforma falla cerrado sin llamar al registro', async () => {
    (resolvePlatformProject as any).mockResolvedValueOnce(null);

    const result = await registerVerticalLead({
      vertical: 'rwa',
      name: 'Ana',
      email: 'ana@example.com',
      source: 'landing_rwa',
      internalBaseUrl: 'https://dash.pandoras.finance',
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe('PLATFORM_PROJECT_NOT_RESOLVED');
    expect(registerRouteMock).not.toHaveBeenCalled();
  });
});
