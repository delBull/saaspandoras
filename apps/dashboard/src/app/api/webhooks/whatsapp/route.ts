import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import crypto from 'crypto';
import { WhatsAppDispatcher } from '@/lib/whatsapp/dispatcher';
import { verifyMetaSignature } from '@/lib/whatsapp/security';
import { recordWebhookRejection } from '@/lib/security/webhook-rejections';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook legado de WhatsApp (`/api/webhooks/whatsapp`).
 *
 * Antes respondía directo con `HermesRuntime.respond` sin pasar por
 * `WhatsAppDispatcher`: no enviaba la bienvenida determinista de contactos de
 * pod, no inyectaba la ficha/contexto del contacto y no persistía los mensajes
 * en `whatsapp_messages`. Meta podía estar apuntando aquí y por eso un contacto
 * registrado recibía una respuesta genérica.
 *
 * Ahora usa exactamente el mismo camino verificado que `/api/whatsapp/simple`:
 * identidad por `phone_number_id`, firma HMAC de la app dueña del número y
 * `WhatsAppDispatcher.dispatch`.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ status: 'bad_request', error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { resolveInboundIdentity, MissingTenantSecretError } = await import('@/lib/whatsapp/inbound-identity');

    let identity;
    try {
      identity = await resolveInboundIdentity(payload);
    } catch (err: any) {
      if (err instanceof MissingTenantSecretError) {
        console.error(`[WhatsApp Webhook] ${err.message}. Fail-closed.`);
        return NextResponse.json(
          { status: 'error', error: 'Server configuration error: missing tenant secret' },
          { status: 500 },
        );
      }
      throw err;
    }

    if (!identity.appSecret) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[WhatsApp Webhook] Sin app secret configurado (fail-closed).');
        return NextResponse.json(
          { status: 'error', error: 'Server configuration error: missing secret' },
          { status: 500 },
        );
      }
      console.warn('[WhatsApp Webhook] Non-production environment missing app secret.');
    } else {
      const signature = request.headers.get('x-hub-signature-256');
      if (!signature) {
        console.warn(
          `[WhatsApp Webhook] Cabecera X-Hub-Signature-256 ausente (tenant=${identity.tenantSlug ?? 'n/a'}, phoneId=${identity.phoneNumberId || 'n/a'}).`,
        );
        await recordWebhookRejection({
          provider: 'whatsapp',
          reason: 'missing_signature',
          request,
          detail: `tenant=${identity.tenantSlug ?? 'n/a'} phoneId=${identity.phoneNumberId || 'n/a'}`,
        });
        return NextResponse.json({ status: 'unauthorized', error: 'Missing x-hub-signature-256 header' }, { status: 401 });
      }
      if (!verifyMetaSignature(rawBody, signature, identity.appSecret)) {
        console.warn(
          `[WhatsApp Webhook] Firma inválida (secreto ${identity.secretSource}, tenant=${identity.tenantSlug ?? 'n/a'}).`,
        );
        await recordWebhookRejection({
          provider: 'whatsapp',
          reason: 'invalid_signature',
          request,
          detail: `tenant=${identity.tenantSlug ?? 'n/a'} secretSource=${identity.secretSource}`,
        });
        return NextResponse.json({ status: 'unauthorized', error: 'Invalid HMAC signature' }, { status: 401 });
      }
    }

    const changeValue = payload.entry?.[0]?.changes?.[0]?.value;
    if (!changeValue) return NextResponse.json({ status: 'ignored' });

    if (!changeValue.messages || changeValue.messages.length === 0) {
      if (changeValue.statuses && changeValue.statuses.length > 0) {
        return NextResponse.json({ status: 'status_ack', handled: true });
      }
      return NextResponse.json({ status: 'no_messages', handled: false });
    }

    const result = await WhatsAppDispatcher.dispatch(payload, {
      rawBody,
      hubSignature: request.headers.get('x-hub-signature-256') || undefined,
      appSecret: identity.appSecret || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[WhatsApp Webhook] Error crítico:', error);
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Error desconocido',
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

export function GET(request: NextRequest) {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  const expected =
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    process.env.META_WEBHOOK_VERIFY_TOKEN ||
    process.env.META_VERIFY_TOKEN ||
    '';

  if (mode === 'subscribe' && expected && token === expected) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  if (mode === 'subscribe') {
    console.warn('[WhatsApp Webhook] Verificación rechazada: token inválido o sin configurar.');
  }
  return NextResponse.json({ error: 'Invalid verification token' }, { status: 403 });
}
