import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { verifySignature } from 'thirdweb/auth';
import { client } from '@saasfly/shared/thirdweb-client';
import {
  db,
  authChallenges,
  portalPasskeyLinks,
  installedProducts,
} from '@saasfly/db-core';
import { eq, and, gt, isNull } from '@saasfly/db-core';
import { signVirtualSessionToken } from '@saasfly/shared';

export const runtime = 'nodejs';

const PORTAL_SESSION_COOKIE = 'pandoras_portal_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/**
 * Login al portal con passkey (wallet in-app de thirdweb).
 * Verifica SIWE + nonce, resuelve el tenant vinculado y emite la misma cookie
 * HttpOnly que el magic link.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const address = String(body?.address || '').toLowerCase();
    const payload = body?.payload || {};
    const signature = body?.signature;

    if (!/^0x[a-f0-9]{40}$/.test(address) || !payload?.message || !payload?.nonce || !signature) {
      return NextResponse.json({ error: 'Payload de passkey incompleto' }, { status: 400 });
    }

    const valid = await verifySignature({
      client,
      message: String(payload.message),
      signature: String(signature),
      address,
    });
    if (!valid) {
      return NextResponse.json({ error: 'Firma de passkey inválida' }, { status: 401 });
    }

    const now = new Date();
    const challenge = await db.query.authChallenges.findFirst({
      where: and(
        eq(authChallenges.nonce, String(payload.nonce)),
        eq(authChallenges.address, address),
        gt(authChallenges.expiresAt, now),
      ),
    });
    if (!challenge) {
      return NextResponse.json({ error: 'Nonce inválido o expirado' }, { status: 401 });
    }
    await db.delete(authChallenges).where(eq(authChallenges.nonce, String(payload.nonce)));

    const link = await db.query.portalPasskeyLinks.findFirst({
      where: (t, { eq, and, isNull }) => and(eq(t.walletAddress, address), isNull(t.revokedAt)),
    });
    if (!link) {
      return NextResponse.json({ error: 'Esta passkey no está activada en ningún portal' }, { status: 404 });
    }

    const sessionToken = signVirtualSessionToken(link.projectId, crypto.randomUUID().replace(/-/g, ''));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(link.installedProductId));
    if (isUuid) {
      await db.update(installedProducts)
        .set({ portalSessionToken: sessionToken, updatedAt: new Date() })
        .where(eq(installedProducts.id, String(link.installedProductId)))
        .catch(() => null);
    }

    const response = NextResponse.json({
      success: true,
      sessionToken,
      projectId: link.projectId,
      product: link.product,
    });
    response.cookies.set({
      name: PORTAL_SESSION_COOKIE,
      value: sessionToken,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
      secure: process.env.NODE_ENV === 'production',
    });
    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno';
    console.error('[PortalPasskeyLogin] Error:', message);
    return NextResponse.json({ error: 'No se pudo iniciar sesión con passkey' }, { status: 500 });
  }
}
