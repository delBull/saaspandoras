import { NextResponse } from 'next/server';
import { resolveNotificationAuth } from '@/lib/agora-notifications/auth';
import { listNotificationsForUser } from '@/lib/agora-notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/v1/me/notifications?limit=&cursor= — bandeja in-app del usuario autenticado. */
export async function GET(request: Request) {
  const session = await resolveNotificationAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para ver tus notificaciones.' },
      { status: 401 },
    );
  }
  try {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') || 20);
    const cursor = url.searchParams.get('cursor');
    const data = await listNotificationsForUser({
      userId: session.userId,
      limit,
      cursor,
    });
    return NextResponse.json(
      {
        ok: true,
        ...data,
        updatedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/notifications GET] error:', error);
    return NextResponse.json(
      { ok: false, error: 'INTERNAL_SERVER_ERROR', message: 'No se pudieron cargar tus notificaciones.' },
      { status: 500 },
    );
  }
}
