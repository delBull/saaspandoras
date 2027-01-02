import { NextResponse, type NextRequest } from 'next/server';
import { syncGovernanceNotifications } from '@/lib/agora-notifications/governance-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET|POST /api/cron/governance-notifications
 * Crea notificaciones in-app idempotentes de propuestas/ejecuciones de los
 * W2EGovernor de tenants con DAO para sus miembros registrados.
 * Auth: Authorization: Bearer $CRON_SECRET o ?key=$CRON_SECRET.
 */
async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? '';
  const bootstrap = process.env.X_BOOTSTRAP_KEY ?? '';
  const header = req.headers.get('authorization') ?? '';
  const key = req.nextUrl.searchParams.get('key') ?? '';
  const authorized =
    (secret && (header === `Bearer ${secret}` || key === secret)) || (bootstrap && key === bootstrap);
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const dryRun = req.nextUrl.searchParams.get('dry') === '1';
  try {
    const summary = await syncGovernanceNotifications({ dryRun });
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'error';
    console.error('[cron/governance-notifications]', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
