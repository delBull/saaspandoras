import { NextResponse } from 'next/server';
import { resolveNotificationAuth } from '@/lib/agora-notifications/auth';
import { markNotificationRead } from '@/lib/agora-notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** PATCH /api/v1/me/notifications/[id]/read — marca una notificación propia como leída. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await resolveNotificationAuth(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const { id } = await params;
  if (!UUID_RE.test(String(id || ''))) {
    return NextResponse.json({ ok: false, error: 'INVALID_ID' }, { status: 400 });
  }
  try {
    const updated = await markNotificationRead({ userId: session.userId, notificationId: id });
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id, read: true });
  } catch (error) {
    console.error('[me/notifications read] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
