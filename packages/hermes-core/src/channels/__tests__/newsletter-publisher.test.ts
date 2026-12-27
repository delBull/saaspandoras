import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NewsletterPublisher,
  type IAudienceProvider,
  type ISenderProvider,
} from '../publishers/newsletter-publisher';

describe('NewsletterPublisher · consentimiento y baja firmada', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('envía individualmente con enlace de baja firmado cuando hay consentIds', async () => {
    vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', 'secreto-baja');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://dash.pandoras.finance');
    const sender: ISenderProvider = {
      name: 'mock',
      send: vi.fn().mockResolvedValue({ messageId: 'msg-1' }),
    };
    const audience: IAudienceProvider = {
      name: 'mock-audience',
      resolveAudience: vi.fn().mockResolvedValue({
        recipients: ['uno@example.com', 'dos@example.com'],
        audienceCount: 2,
        consentIds: { 'uno@example.com': 'c-uno', 'dos@example.com': 'c-dos' },
      }),
    };
    const publisher = new NewsletterPublisher(sender, audience);

    const receipt = await publisher.publish(
      { apiKey: 're_test_12345678', fromEmail: 'news@snarai.mx' },
      {
        text: 'Nuevo artículo en el blog',
        contentType: 'markdown',
        ctaUrl: 'https://blog.pandoras.finance/es/posts/test',
        ctaLabel: 'Leer artículo completo',
        subject: 'Artículo nuevo',
        idempotencyKey: 'blog-1',
      },
      { canonicalOrgId: 'org-uuid', integrationId: 'int-news', accountHandle: 'Lista' },
    );

    expect(receipt.success).toBe(true);
    expect(sender.send).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 're_test_12345678',
        from: 'news@snarai.mx',
        subject: 'Artículo nuevo',
        messages: expect.arrayContaining([
          expect.objectContaining({
            to: 'uno@example.com',
            html: expect.stringContaining('/api/email/unsubscribe?c=c-uno'),
            headers: expect.objectContaining({
              'List-Unsubscribe': expect.stringContaining('/api/email/unsubscribe?c=c-uno&t='),
            }),
          }),
          expect.objectContaining({
            to: 'dos@example.com',
            html: expect.stringContaining('/api/email/unsubscribe?c=c-dos'),
          }),
        ]),
      }),
    );
    const sentMessages = (sender.send as any).mock.calls[0][0].messages as Array<{ html: string }>;
    expect(sentMessages[0]!.html).toContain('Leer artículo completo');
    expect(sentMessages[0]!.html).not.toContain('c-dos');
  });

  it('falla cerrado si hay consentimientos pero falta el secreto de baja', async () => {
    vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', '');
    vi.stubEnv('CRON_SECRET', '');
    const sender: ISenderProvider = {
      name: 'mock',
      send: vi.fn().mockResolvedValue({ messageId: 'msg-1' }),
    };
    const audience: IAudienceProvider = {
      name: 'mock-audience',
      resolveAudience: vi.fn().mockResolvedValue({
        recipients: ['uno@example.com'],
        audienceCount: 1,
        consentIds: { 'uno@example.com': 'c-uno' },
      }),
    };
    const publisher = new NewsletterPublisher(sender, audience);
    const receipt = await publisher.publish(
      { apiKey: 're_test_12345678' },
      { text: 'hola', contentType: 'text', idempotencyKey: 'k-1' },
      { canonicalOrgId: 'org-uuid', integrationId: 'int-news', accountHandle: 'Lista' },
    );
    expect(receipt.success).toBe(false);
    expect(receipt.errorCode).toBe('PROVIDER_AUTH_INVALID');
    expect(sender.send).not.toHaveBeenCalled();
  });

  it('usa Resend de plataforma con el alias del tenant sin guardar la llave', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_platform_test_123');
    vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', 'secreto-baja');
    const sender: ISenderProvider = {
      name: 'mock',
      send: vi.fn().mockResolvedValue({ messageId: 'msg-platform' }),
    };
    const audience: IAudienceProvider = {
      name: 'mock-audience',
      resolveAudience: vi.fn().mockResolvedValue({
        recipients: ['uno@example.com'],
        audienceCount: 1,
        consentIds: { 'uno@example.com': 'c-uno' },
      }),
    };
    const publisher = new NewsletterPublisher(sender, audience);
    const receipt = await publisher.publish(
      { provider: 'platform_resend', fromEmail: 'snarai@pandoras.finance' },
      { text: 'hola', contentType: 'text', idempotencyKey: 'platform-1' },
      { canonicalOrgId: 'org-uuid', integrationId: 'int-news', accountHandle: 'S-Narai Newsletter' },
    );
    expect(receipt.success).toBe(true);
    expect(sender.send).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 're_platform_test_123', from: 'snarai@pandoras.finance' }),
    );
  });

  it('rechaza audiencia vacía sin llamar al transporte', async () => {
    const sender: ISenderProvider = {
      name: 'mock',
      send: vi.fn(),
    };
    const audience: IAudienceProvider = {
      name: 'mock-audience',
      resolveAudience: vi.fn().mockResolvedValue({ recipients: [], audienceCount: 0 }),
    };
    const publisher = new NewsletterPublisher(sender, audience);
    const receipt = await publisher.publish(
      { apiKey: 're_test_12345678' },
      { text: 'hola', contentType: 'text', idempotencyKey: 'k-2' },
      { canonicalOrgId: 'org-uuid', integrationId: 'int-news', accountHandle: 'Lista' },
    );
    expect(receipt.success).toBe(false);
    expect(receipt.errorCode).toBe('PROVIDER_PAYLOAD_INVALID');
    expect(sender.send).not.toHaveBeenCalled();
  });
});
