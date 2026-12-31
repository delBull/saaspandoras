import { NextResponse, type NextRequest } from 'next/server';
import { preflightDeliverables } from '@/lib/content/keyword-preflight';
import { recordActionEvent } from '@/lib/governance/action-ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * `GET|POST /api/cron/content-preflight` — verifica que cada entregable
 * configurado (PDF + landing `/r/<org>/<code>`) responda < 400. Si algo falla,
 * lo registra en el ledger y avisa al equipo/tenant para corregirlo antes de
 * que una pieza lo prometa.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? '';
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? '';
  const header = req.headers.get('authorization') ?? '';
  const key = req.nextUrl.searchParams.get('key') ?? '';
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const orgFilter = req.nextUrl.searchParams.get('org') || undefined;
    const results = await preflightDeliverables(orgFilter);
    const failures = results.filter((r) => !r.ok);

    for (const failure of failures) {
      await recordActionEvent({
        orgId: failure.org,
        actionType: 'keyword.deliver',
        status: 'FAILED',
        resourceScope: `deliverable:${failure.code}`,
        proposedBy: 'cron:content-preflight',
        result: {
          code: failure.code,
          pdfStatus: failure.pdfStatus,
          landingStatus: failure.landingStatus,
          pdfUrl: failure.pdfUrl,
          landingUrl: failure.landingUrl,
        },
      });
    }

    if (failures.length > 0) {
      const byOrg = new Map<string, typeof failures>();
      for (const failure of failures) {
        const list = byOrg.get(failure.org) ?? [];
        list.push(failure);
        byOrg.set(failure.org, list);
      }
      for (const [org, list] of byOrg) {
        const lines = [
          '<b>Preflight de entregables con fallos</b>',
          `Organización: ${org}`,
          ...list.map(
            (f) =>
              `• ${f.code}: PDF ${f.pdfStatus ?? 'ERROR'} · landing ${f.landingStatus ?? 'ERROR'}`,
          ),
          '',
          'Corrige URL/config antes de aprobar piezas que prometan esa keyword.',
        ];
        const text = lines.join('\n');
        try {
          if (org === 'pandoras') {
            const { notifyTeamTelegram } = await import('@/lib/nexus/telegram-notify');
            await notifyTeamTelegram(text, { roles: ['SUPER_ADMIN', 'ADMIN', 'ADMIN_OPERATIONS'] });
          } else {
            const { notifyTenant } = await import('@/lib/marketing/launches');
            await notifyTenant(org, text);
          }
        } catch (alertErr) {
          console.warn('[cron/content-preflight] alert failed:', alertErr);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      checked: results.length,
      failures: failures.length,
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[cron/content-preflight]', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
