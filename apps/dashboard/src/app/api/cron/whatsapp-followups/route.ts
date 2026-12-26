import { NextResponse } from 'next/server';
import { processDueWhatsAppFollowups } from '@/lib/whatsapp/closer-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/whatsapp-followups
 *
 * Procesa la secuencia de seguimiento automático por WhatsApp del cerrador
 * (toque 1 a +4 h y toque 2 a +20 h desde el último inbound del lead).
 *
 * Garantías:
 * - Auth fail-closed con `Authorization: Bearer $CRON_SECRET` (patrón de
 *   `subscription-lifecycle`). Vercel Cron manda el header automáticamente.
 * - Sólo envía si el lead del tenant tiene `consent = true`, no hay opt-out,
 *   no está pausado, no hay handoff humano y sigue dentro de la ventana de
 *   servicio de 24 h de WhatsApp.
 * - Cada fila se reclama de forma atómica (`scheduled` → `sending`) antes de
 *   llamar a Meta; nunca se usa el número maestro para otro tenant.
 * - `?dry=1` devuelve la vista previa de lo que se enviaría sin reclamar ni
 *   enviar nada. `?limit=N` acota el lote (máx. 100).
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ ok: false, error: 'CRON_SECRET_NOT_CONFIGURED' }, { status: 503 });
  }
  if (req.headers.get('authorization') !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const dryRun = url.searchParams.get('dry') === '1';
    const rawLimit = Number(url.searchParams.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 50;

    const summary = await processDueWhatsAppFollowups({ dryRun, limit });

    return NextResponse.json({ ok: true, ...summary });
  } catch (error: unknown) {
    console.error('[cron/whatsapp-followups] error:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'error' },
      { status: 500 },
    );
  }
}
