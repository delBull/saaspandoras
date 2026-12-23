/**
 * Webhook de Facebook Page (Meta) — comentarios/mensajes con palabra clave.
 *
 * GET  → verificación de suscripción (hub.challenge)
 * POST → comentario o mensaje con keyword → respuesta privada/DM con landing
 *
 * Mismo modelo adversarial que el webhook de Instagram: el tenant se resuelve
 * por `entry[0].id` (Página dueña), la firma HMAC se valida con el app secret
 * del tenant y cualquier cuenta desconocida se ignora con 200 para no generar
 * reintentos infinitos de Meta.
 */
import { NextResponse } from 'next/server';
import { verifyMetaSignature } from '@/lib/whatsapp/security';
import { recordWebhookRejection } from '@/lib/security/webhook-rejections';
import { verifyInstagramChallenge } from '@/lib/social/instagram';
import {
  handleFacebookEvent,
  parseFacebookWebhook,
  resolveFacebookIdentity,
} from '@/lib/social/facebook';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && verifyInstagramChallenge(token)) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  // Un GET sin parámetros (health check, navegador) no es un intento de
  // verificación: se rechaza en silencio para no llenar logs de amarillos.
  if (mode || token) {
    console.warn('[Facebook Webhook] Verificación rechazada (mode=%s)', mode);
  }
  return new NextResponse('Forbidden', { status: 403 });
}

export async function POST(request: Request) {
  const bodyText = await request.text();
  let body: any;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (body?.object && body.object !== 'page') {
    return NextResponse.json({ received: true, ignored: body.object });
  }

  const { pageId, events } = parseFacebookWebhook(body);
  if (!pageId || events.length === 0) {
    return NextResponse.json({ received: true, events: 0 });
  }

  const identity = await resolveFacebookIdentity(pageId);
  if (!identity) {
    console.warn(`[Facebook Webhook] Página ${pageId} sin tenant asignado. Ignorado.`);
    return NextResponse.json({ received: true, tenant: null });
  }

  const signatureHeader = request.headers.get('x-hub-signature-256');
  if (!identity.appSecret) {
    if (process.env.NODE_ENV === 'production') {
      console.error(
        `❌ [Facebook Webhook] Falta ${identity.secretSource} para ${identity.tenantSlug}. Fail-closed.`,
      );
      return NextResponse.json(
        { error: 'Server configuration error: missing tenant secret' },
        { status: 500 },
      );
    }
    console.warn(`⚠️ [Facebook Webhook] Sin ${identity.secretSource} fuera de producción.`);
  } else {
    if (!signatureHeader) {
      console.warn('[Facebook Webhook] Falta x-hub-signature-256.');
      await recordWebhookRejection({
        provider: 'facebook',
        reason: 'missing_signature',
        request,
        detail: `tenant=${identity.tenantSlug} page=${identity.pageId}`,
      });
      return NextResponse.json({ error: 'Missing x-hub-signature-256 header' }, { status: 401 });
    }
    if (!verifyMetaSignature(bodyText, signatureHeader, identity.appSecret)) {
      console.warn(`[Facebook Webhook] Firma inválida (tenant=${identity.tenantSlug}, page=${identity.pageId}).`);
      await recordWebhookRejection({
        provider: 'facebook',
        reason: 'invalid_signature',
        request,
        detail: `tenant=${identity.tenantSlug} page=${identity.pageId}`,
      });
      return NextResponse.json({ error: 'Invalid HMAC signature' }, { status: 401 });
    }
  }

  const results: Record<string, number> = {};
  for (const event of events) {
    const outcome = await handleFacebookEvent({ identity, event }).catch((err: any) => {
      console.warn(`[Facebook Webhook] Evento ${event.externalId} falló: ${err?.message || err}`);
      return 'FAILED' as const;
    });
    results[outcome] = (results[outcome] || 0) + 1;
  }

  return NextResponse.json({
    received: true,
    tenant: identity.tenantSlug,
    events: events.length,
    results,
  });
}
