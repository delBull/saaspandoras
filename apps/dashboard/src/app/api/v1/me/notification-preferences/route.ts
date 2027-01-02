import { NextResponse } from 'next/server';
import { db, users, eq } from '@saasfly/db-core';
import { resolveNotificationAuth } from '@/lib/agora-notifications/auth';
import {
  extractNotificationPreferences,
  mergeNotificationPreferences,
  notificationPreferencesPatchSchema,
  upsertNotificationPreferencesTag,
} from '@/lib/agora-notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET/PATCH /api/v1/me/notification-preferences — preferencias in-app/push por categoría. */
export async function GET(request: Request) {
  try {
    const session = await resolveNotificationAuth(request);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para ver tus preferencias.' },
        { status: 401 },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        preferences: extractNotificationPreferences(session.user.tags),
        categories: [
          'governance',
          'marketplace',
          'wallet',
          'rewards',
          'security',
          'legal',
        ],
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/notification-preferences GET] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await resolveNotificationAuth(request);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para actualizar tus preferencias.' },
        { status: 401 },
      );
    }
    const body = await request.json().catch(() => null);
    const parsed = notificationPreferencesPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: 'INVALID_PREFERENCES',
          message: 'Preferencias inválidas.',
          fields: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }
    const current = extractNotificationPreferences(session.user.tags);
    const next = mergeNotificationPreferences(current, parsed.data);
    const nextTags = upsertNotificationPreferencesTag(session.user.tags, next);
    const now = new Date();
    await db
      .update(users)
      .set({ tags: nextTags, updatedAt: now })
      .where(eq(users.id, session.user.id));

    return NextResponse.json(
      { ok: true, preferences: next, updatedAt: now.toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/notification-preferences PATCH] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
