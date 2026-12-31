import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuth } from '@saasfly/auth-sdk';
import { db, pushDevices, eq, and, desc } from '@saasfly/db-core';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireWallet(request: Request): Promise<{ wallet: string; userId: string } | null> {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) return null;
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) return null;
  const user = await resolveCoreUser({ walletAddress: wallet });
  if (!user) return null;
  return { wallet, userId: String(user.id) };
}

const registerSchema = z.object({
  token: z.string().trim().min(10).max(500),
  platform: z.enum(['ios', 'android', 'web']),
  deviceId: z.string().trim().max(255).optional(),
  appVersion: z.string().trim().max(50).optional(),
});

/**
 * GET /api/v1/me/push/devices — dispositivos push del usuario autenticado.
 * No devuelve el token completo (sólo metadatos).
 */
export async function GET(request: Request) {
  const session = await requireWallet(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }
  try {
    const rows = await db
      .select({
        id: pushDevices.id,
        platform: pushDevices.platform,
        deviceId: pushDevices.deviceId,
        appVersion: pushDevices.appVersion,
        enabled: pushDevices.enabled,
        createdAt: pushDevices.createdAt,
        updatedAt: pushDevices.updatedAt,
      })
      .from(pushDevices)
      .where(eq(pushDevices.userId, session.userId))
      .orderBy(desc(pushDevices.updatedAt))
      .limit(20);
    return NextResponse.json({ ok: true, devices: rows }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[me/push/devices] GET error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

/** POST /api/v1/me/push/devices — registra/actualiza el token Expo push. */
export async function POST(request: Request) {
  const session = await requireWallet(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'INVALID_INPUT' }, { status: 400 });
  }
  const { token, platform, deviceId, appVersion } = parsed.data;
  try {
    const now = new Date();
    const [row] = await db
      .insert(pushDevices)
      .values({
        userId: session.userId,
        walletAddress: session.wallet,
        platform,
        token,
        deviceId: deviceId ?? null,
        appVersion: appVersion ?? null,
        enabled: true,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: pushDevices.token,
        set: {
          userId: session.userId,
          walletAddress: session.wallet,
          platform,
          deviceId: deviceId ?? null,
          appVersion: appVersion ?? null,
          enabled: true,
          updatedAt: now,
        },
      })
      .returning({ id: pushDevices.id });
    return NextResponse.json({ ok: true, id: row ? String(row.id) : null }, { status: 201 });
  } catch (error) {
    console.error('[me/push/devices] POST error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

/** DELETE /api/v1/me/push/devices?token=... — revoca el token del usuario. */
export async function DELETE(request: Request) {
  const session = await requireWallet(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 });
  }
  const token = new URL(request.url).searchParams.get('token')?.trim();
  if (!token) {
    return NextResponse.json({ ok: false, error: 'MISSING_TOKEN' }, { status: 400 });
  }
  try {
    await db
      .delete(pushDevices)
      .where(and(eq(pushDevices.token, token), eq(pushDevices.userId, session.userId)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[me/push/devices] DELETE error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
