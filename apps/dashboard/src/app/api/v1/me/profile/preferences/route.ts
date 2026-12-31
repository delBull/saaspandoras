import { NextResponse } from 'next/server';
import { getAuth } from '@saasfly/auth-sdk';
import { db, users, eq } from '@saasfly/db-core';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';
import {
  extractProfilePreferences,
  mergeProfilePreferences,
  profilePreferencesPatchSchema,
  upsertProfilePreferencesTag,
} from '@/lib/profile/preferences';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET/PATCH /api/v1/me/profile/preferences
 *
 * Preferencias del perfil Agora del usuario autenticado (sesión JWT).
 * La identidad canónica sale sólo de la sesión verificada, nunca de una
 * wallet enviada por el cliente. Persisten en `users.tags` (tag propio) para
 * no requerir migración de schema.
 */
async function resolveAuthenticatedUser(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) return null;
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) return null;
  return resolveCoreUser({ walletAddress: wallet });
}

export async function GET(request: Request) {
  try {
    const user = await resolveAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para ver tus preferencias.' },
        { status: 401 },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        preferences: extractProfilePreferences(user.tags),
        hasEmail: Boolean(user.email),
        updatedAt: user.updatedAt ? new Date(user.updatedAt).toISOString() : null,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/profile/preferences GET] error:', error);
    return NextResponse.json(
      { ok: false, error: 'INTERNAL_SERVER_ERROR', message: 'No se pudieron cargar tus preferencias.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await resolveAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para actualizar tus preferencias.' },
        { status: 401 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = profilePreferencesPatchSchema.safeParse(body);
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

    const current = extractProfilePreferences(user.tags);
    const next = mergeProfilePreferences(current, parsed.data);
    const nextTags = upsertProfilePreferencesTag(user.tags, next);
    const now = new Date();

    await db
      .update(users)
      .set({ tags: nextTags, updatedAt: now })
      .where(eq(users.id, user.id));

    return NextResponse.json(
      {
        ok: true,
        preferences: next,
        hasEmail: Boolean(user.email),
        updatedAt: now.toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/profile/preferences PATCH] error:', error);
    return NextResponse.json(
      { ok: false, error: 'INTERNAL_SERVER_ERROR', message: 'No se pudieron guardar tus preferencias.' },
      { status: 500 },
    );
  }
}
