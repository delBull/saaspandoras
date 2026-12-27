/**
 * 📰 Newsletter Direct Sovereign Publisher (FASE 2 + SMTP)
 * apps/dashboard/src/lib/hermes/channels/publishers/newsletter-publisher.ts
 *
 * Implements clean architectural separation:
 * Sender Provider (Execution/Transport) ≠ Audience/List Provider (Targeting/Subscribers).
 *
 * MANDATORY INVARIANTS:
 * 1. Sender Provider is decoupled from Audience Provider.
 * 2. Never exposes API keys or recipient PII in public receipt.
 * 3. Requires verifiable transmission receipt; fails closed if transport rejects.
 * 4. Audiencia por consentimiento: sólo `email_consents` activos del tenant.
 * 5. Cada destinatario con consentimiento lleva baja firmada (HMAC) en el pie.
 *
 * Transportes soportados:
 *  - Resend API (`apiKey`), comportamiento histórico.
 *  - SMTP (`provider=smtp`, host/puerto/TLS/usuario/contraseña) con
 *    `smtp-transport.ts` (sin dependencias externas).
 */

import crypto from 'node:crypto';
import type {
  IChannelPublisher,
  PublicationPayload,
  PublicationReceipt,
  PublisherContext,
  PublicationErrorCode,
} from './publisher.types';
import { db, sql } from '@saasfly/db-core';
import { projects } from '@saasfly/db-core/schema';
import { or } from '@saasfly/db-core';
import {
  SmtpTransportError,
  isSmtpCredentials,
  normalizeSmtpConfig,
  sendSmtpMessages,
  type SmtpConfig,
} from './smtp-transport';

/**
 * 1. SENDER PROVIDER CONTRACT (Transport Layer)
 */
export interface SenderMessage {
  to: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
}

export interface ISenderProvider {
  readonly name: string;
  send(options: {
    apiKey: string;
    from: string;
    to: string[];
    subject: string;
    body: string;
    smtp?: SmtpConfig;
    /** Mensajes individuales (p. ej. con baja firmada por destinatario). */
    messages?: SenderMessage[];
  }): Promise<{ messageId: string }>;
}

export class ResendSenderProvider implements ISenderProvider {
  readonly name = 'resend';

  async send(options: {
    apiKey: string;
    from: string;
    to: string[];
    subject: string;
    body: string;
    smtp?: SmtpConfig;
    messages?: SenderMessage[];
  }): Promise<{ messageId: string }> {
    const wrap = (htmlBody: string) =>
      `<div style="font-family: sans-serif; line-height: 1.6; color: #111;">${htmlBody}</div>`;

    const payloads = options.messages?.length
      ? options.messages.map((message) => ({
          from: options.from,
          to: [message.to],
          subject: options.subject,
          html: wrap(message.html),
          ...(message.headers ? { headers: message.headers } : {}),
        }))
      : [
          {
            from: options.from,
            to: options.to,
            subject: options.subject,
            html: wrap(options.body),
          },
        ];

    let firstId = '';
    for (const payload of payloads) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.id) {
        const errorMsg = data?.message || `HTTP ${res.status}`;
        throw new Error(`[ResendSenderProvider] Send failed: ${errorMsg}`);
      }
      if (!firstId) firstId = data.id;
    }

    return { messageId: firstId };
  }
}

export class SmtpSenderProvider implements ISenderProvider {
  readonly name = 'smtp';

  async send(options: {
    apiKey: string;
    from: string;
    to: string[];
    subject: string;
    body: string;
    smtp?: SmtpConfig;
    messages?: SenderMessage[];
  }): Promise<{ messageId: string }> {
    if (!options.smtp) {
      throw new SmtpTransportError('VALIDATION_ERROR', 'Configuración SMTP ausente.');
    }
    const config = normalizeSmtpConfig(options.smtp as unknown as Record<string, unknown>);
    const messages: SenderMessage[] =
      options.messages?.length
        ? options.messages
        : options.to.map((to) => ({ to, html: options.body }));

    const { messageIds } = await sendSmtpMessages(
      config,
      messages.map((message) => ({
        from: config.fromEmail || options.from,
        to: message.to,
        subject: options.subject,
        html: message.html,
        text: message.text ?? message.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        headers: message.headers,
      })),
    );
    if (!messageIds.length) {
      throw new SmtpTransportError('PROVIDER_UNAVAILABLE', 'El servidor SMTP no aceptó ningún mensaje.');
    }
    return { messageId: messageIds[0]! };
  }
}

/**
 * 2. AUDIENCE PROVIDER CONTRACT (Recipients / Subscribers Layer)
 */
export interface IAudienceProvider {
  readonly name: string;
  resolveAudience(canonicalOrgId: string, listId?: string): Promise<{
    recipients: string[];
    audienceCount: number;
    /** consent id por email para armar la baja firmada. */
    consentIds?: Record<string, string>;
  }>;
}

function extractRows<T = Record<string, unknown>>(result: unknown): T[] {
  if (!result) return [];
  if (Array.isArray(result)) return result as T[];
  const rows = (result as { rows?: unknown }).rows;
  return Array.isArray(rows) ? (rows as T[]) : [];
}

export class TenantLeadAudienceProvider implements IAudienceProvider {
  readonly name = 'tenant_consents';

  async resolveAudience(canonicalOrgId: string, listId?: string): Promise<{
    recipients: string[];
    audienceCount: number;
    consentIds?: Record<string, string>;
  }> {
    // If a specific test/single recipient is provided via listId, return it
    if (listId && listId.includes('@')) {
      return { recipients: [listId], audienceCount: 1 };
    }

    const project = await db.query.projects.findFirst({
      where: or(
        sql`CAST(${projects.organizationId} AS text) = ${canonicalOrgId}`,
        sql`${projects.slug} = ${canonicalOrgId}`,
      ),
      columns: { id: true, slug: true },
    });

    if (!project) {
      return { recipients: [], audienceCount: 0 };
    }

    const result = await db.execute(sql`
      select id::text as id, email
        from email_consents
       where canonical_org_id in (${project.slug}, ${canonicalOrgId})
         and revoked_at is null
       order by granted_at asc
       limit 500
    `);
    const rows = extractRows<{ id?: string; email?: string }>(result);
    const consentIds: Record<string, string> = {};
    const recipients: string[] = [];
    for (const row of rows) {
      const email = String(row.email ?? '').trim().toLowerCase();
      const id = String(row.id ?? '').trim();
      if (!email || !email.includes('@') || !id) continue;
      if (consentIds[email]) continue;
      consentIds[email] = id;
      recipients.push(email);
    }
    return { recipients, audienceCount: recipients.length, consentIds };
  }
}

function unsubscribeSecret(): string | null {
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.CRON_SECRET || '';
  return secret.trim() ? secret.trim() : null;
}

function unsubscribeUrlFor(consentId: string, secret: string): string {
  const token = crypto.createHmac('sha256', secret).update(consentId).digest('hex').slice(0, 32);
  const base = (process.env.NEXT_PUBLIC_APP_URL || 'https://dash.pandoras.finance').replace(/\/$/, '');
  return `${base}/api/email/unsubscribe?c=${encodeURIComponent(consentId)}&t=${token}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 3. NEWSLETTER PUBLISHER (Orchestrator combining Sender + Audience)
 */
export class NewsletterPublisher implements IChannelPublisher {
  readonly channel = 'newsletter' as const;

  private sender: ISenderProvider | null;
  private audience: IAudienceProvider;

  constructor(sender?: ISenderProvider, audience?: IAudienceProvider) {
    this.sender = sender || null;
    this.audience = audience || new TenantLeadAudienceProvider();
  }

  async publish(
    credentials: Record<string, unknown>,
    payload: PublicationPayload,
    context: PublisherContext
  ): Promise<PublicationReceipt> {
    const provider = String(credentials?.provider ?? '').trim().toLowerCase();
    const usesPlatformResend = provider === 'platform_resend' || provider === 'platform_email';
    const smtpConfig = !usesPlatformResend && isSmtpCredentials(credentials)
      ? normalizeSmtpConfig(credentials)
      : null;
    const apiKey = usesPlatformResend
      ? String(process.env.RESEND_API_KEY ?? '').trim()
      : typeof credentials?.apiKey === 'string'
        ? credentials.apiKey.trim()
        : '';
    const explicitFrom = String(credentials?.fromEmail || context.metadata?.fromEmail || '').trim();
    const fromAddress =
      explicitFrom || (smtpConfig || usesPlatformResend ? '' : 'Hermes Dispatch <updates@pandoras.finance>');

    if (usesPlatformResend) {
      if (!apiKey) {
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: 'PROVIDER_AUTH_INVALID',
          errorMessage: 'NOT_CONFIGURED: falta RESEND_API_KEY de la plataforma.',
          retryable: false,
        };
      }
      if (!explicitFrom) {
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: 'PROVIDER_AUTH_INVALID',
          errorMessage: 'Missing platform newsletter fromEmail.',
          retryable: false,
        };
      }
    } else if (smtpConfig) {
      if (!smtpConfig.fromEmail) {
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: 'PROVIDER_AUTH_INVALID',
          errorMessage: 'Missing SMTP fromEmail.',
          retryable: false,
        };
      }
      if (!smtpConfig.username || !smtpConfig.password) {
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: 'PROVIDER_AUTH_INVALID',
          errorMessage: 'Missing SMTP username/password.',
          retryable: false,
        };
      }
    } else if (!apiKey) {
      return {
        success: false,
        channel: this.channel,
        idempotencyKey: payload.idempotencyKey,
        errorCode: 'PROVIDER_AUTH_INVALID',
        errorMessage: 'Missing Newsletter provider API key.',
        retryable: false,
      };
    }

    // 1. Resolve Audience independently from transport (only active consents)
    let recipients: string[];
    let consentIds: Record<string, string> | undefined;
    try {
      const audience = await this.audience.resolveAudience(
        context.canonicalOrgId,
        context.metadata?.listId as string,
      );
      recipients = audience.recipients;
      consentIds = audience.consentIds;
    } catch (err: any) {
      return {
        success: false,
        channel: this.channel,
        idempotencyKey: payload.idempotencyKey,
        errorCode: 'PROVIDER_NETWORK_ERROR',
        errorMessage: `No se pudo resolver la audiencia: ${err?.message || 'error'}`,
        retryable: true,
      };
    }

    if (recipients.length === 0) {
      return {
        success: false,
        channel: this.channel,
        idempotencyKey: payload.idempotencyKey,
        errorCode: 'PROVIDER_PAYLOAD_INVALID',
        errorMessage: 'Audience resolution returned 0 valid recipients.',
        retryable: false,
      };
    }

    // 2. Format newsletter HTML
    const ctaLabel = payload.ctaLabel || 'Acceder a la oportunidad';
    let bodyHtml = payload.text.replace(/\n/g, '<br/>');
    if (payload.ctaUrl) {
      bodyHtml += `<br/><br/><a href="${escapeHtml(payload.ctaUrl)}" style="background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; display: inline-block;">${escapeHtml(ctaLabel)}</a>`;
    }

    const subject =
      payload.subject ||
      (context.metadata?.subject as string) ||
      'Actualización Exclusiva — Hermes Growth';

    let perRecipientMessages: SenderMessage[] | undefined;
    if (consentIds && Object.keys(consentIds).length > 0) {
      const secret = unsubscribeSecret();
      if (!secret) {
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: 'PROVIDER_AUTH_INVALID',
          errorMessage: 'NOT_CONFIGURED: falta EMAIL_UNSUBSCRIBE_SECRET o CRON_SECRET para la baja.',
          retryable: false,
        };
      }
      perRecipientMessages = recipients.map((email) => {
        const consentId = consentIds?.[email];
        if (!consentId) {
          return {
            to: email,
            html: bodyHtml,
            text: payload.text,
          };
        }
        const unsubscribeUrl = unsubscribeUrlFor(consentId, secret);
        const footerHtml = `<br/><hr style="border:0;border-top:1px solid #ddd;margin:24px 0"/><p style="font-size:12px;color:#666">Si no quieres recibir más correos, <a href="${escapeHtml(unsubscribeUrl)}">date de baja aquí</a>.</p>`;
        const footerText = `\n\n---\nSi no quieres recibir más correos, date de baja aquí: ${unsubscribeUrl}`;
        return {
          to: email,
          html: bodyHtml + footerHtml,
          text: payload.text + footerText,
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
          },
        };
      });
    }

    const sender =
      this.sender ??
      (smtpConfig ? new SmtpSenderProvider() : new ResendSenderProvider());

    try {
      const { messageId } = await sender.send({
        apiKey,
        from: fromAddress,
        to: recipients,
        subject,
        body: bodyHtml,
        ...(smtpConfig ? { smtp: smtpConfig } : {}),
        ...(perRecipientMessages ? { messages: perRecipientMessages } : {}),
      });

      return {
        success: true,
        channel: this.channel,
        externalPostId: messageId,
        externalUrl: smtpConfig ? undefined : `https://resend.com/emails/${messageId}`,
        publishedAt: new Date().toISOString(),
        idempotencyKey: payload.idempotencyKey,
      };
    } catch (err: any) {
      if (err instanceof SmtpTransportError) {
        const mapped: Record<SmtpTransportError['code'], { code: PublicationErrorCode; retryable: boolean }> = {
          VALIDATION_ERROR: { code: 'PROVIDER_PAYLOAD_INVALID', retryable: false },
          INVALID_CREDENTIALS: { code: 'PROVIDER_AUTH_INVALID', retryable: false },
          PROVIDER_UNAVAILABLE: { code: 'PROVIDER_NETWORK_ERROR', retryable: true },
          SMTP_SECURITY_ERROR: { code: 'PROVIDER_NETWORK_ERROR', retryable: false },
          PROVIDER_PAYLOAD_INVALID: { code: 'PROVIDER_PAYLOAD_INVALID', retryable: false },
        };
        const mappedCode = mapped[err.code] ?? { code: 'PROVIDER_PAYLOAD_INVALID', retryable: false };
        return {
          success: false,
          channel: this.channel,
          idempotencyKey: payload.idempotencyKey,
          errorCode: mappedCode.code,
          errorMessage: err.message,
          retryable: mappedCode.retryable,
        };
      }

      const errMsg = err?.message || 'Failed to dispatch email';
      let errorCode: PublicationErrorCode = 'PROVIDER_PAYLOAD_INVALID';
      let retryable = false;

      if (errMsg.includes('401') || errMsg.includes('API key') || errMsg.includes('Unauthorized')) {
        errorCode = 'PROVIDER_AUTH_INVALID';
        retryable = false;
      } else if (errMsg.includes('429') || errMsg.includes('rate limit')) {
        errorCode = 'PROVIDER_RATE_LIMIT';
        retryable = true;
      } else if (errMsg.includes('Network') || errMsg.includes('fetch')) {
        errorCode = 'PROVIDER_NETWORK_ERROR';
        retryable = true;
      }

      return {
        success: false,
        channel: this.channel,
        idempotencyKey: payload.idempotencyKey,
        errorCode,
        errorMessage: errMsg,
        retryable,
      };
    }
  }
}
