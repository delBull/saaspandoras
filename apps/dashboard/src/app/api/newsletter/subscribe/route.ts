import { NextResponse } from 'next/server';
import { subscribeEmailConsent } from '@/lib/newsletter/store';
import { normalizeOrgSlug } from '@/lib/governance/autonomy';
import { checkRateLimit } from '@/lib/deal-signing/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/newsletter/subscribe
 *
 * Suscripción pública al newsletter de una organización (por defecto
 * `pandoras`, la del blog). Escribe en `email_consents` con `source='web'` y
 * consentimiento explícito del formulario. Re-suscribirse reactiva una baja
 * previa (derecho del titular), nunca al revés.
 *
 * Body: `{ "email": "persona@dominio.com", "org": "pandoras" }`
 */
export async function POST(req: Request) {
  let body: { email?: unknown; org?: unknown } = {};
  try {
    body = (await req.json()) as { email?: unknown; org?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const org = normalizeOrgSlug(typeof body.org === 'string' ? body.org : 'pandoras');
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0]?.trim() || null;

  const limit = await checkRateLimit(`newsletter-subscribe:${org}:${ip || 'unknown'}`, 10, 60_000, {
    failClosed: true,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'RATE_LIMITED', message: 'Demasiados intentos; intenta de nuevo en un minuto.' },
      { status: 429 },
    );
  }

  try {
    await subscribeEmailConsent({
      orgSlug: org,
      email,
      ip,
      userAgent: req.headers.get('user-agent'),
    });
    return NextResponse.json({
      ok: true,
      message: 'Suscripción registrada. Puedes darte de baja desde cualquier correo.',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    if (message.startsWith('VALIDATION_ERROR')) {
      return NextResponse.json(
        { ok: false, error: 'VALIDATION_ERROR', message: message.replace(/^VALIDATION_ERROR:\s*/, '') },
        { status: 400 },
      );
    }
    console.error('[api/newsletter/subscribe]', message);
    return NextResponse.json(
      { ok: false, error: 'UNAVAILABLE', message: 'No se pudo registrar la suscripción.' },
      { status: 500 },
    );
  }
}
