import { NextResponse } from 'next/server';
import { resolveNotificationAuth } from '@/lib/agora-notifications/auth';
import { markAllNotificationsRead } from '@/lib/agora-notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/v1/me/notifications/read-all — marca todas las notificaciones como leídas. */
export async function POST(request: Request) {
  const session = await resolveNotificationAuth(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }
  try {
    const updated = await markAllNotificationsRead(session.userId);
    return NextResponse.json({ ok: true, updated });
  } catch (error) {
    console.error('[me/notifications read-all] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
