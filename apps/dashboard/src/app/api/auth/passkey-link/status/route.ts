import { NextResponse } from 'next/server';
import { db, passkeyIdentityLinks } from '@saasfly/db-core';
import { getAuth } from '@saasfly/auth-sdk';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Estado de passkey del usuario autenticado (para la alerta in-app).
 *
 * - Sólo responde con sesión JWT verificada (misma autoridad que /api/auth/passkey-link).
 * - `hasPasskey` = existe al menos un vínculo activo en `passkey_identity_links`.
 * - No devuelve datos sensibles; `subject` es el id interno para recordar el descarte.
 */
export async function GET(request: Request) {
  try {
    const auth = await getAuth(request.headers);
    const canonicalAddress = auth.isVerified ? auth.session?.address?.toLowerCase() : null;
    if (!canonicalAddress) {
      return NextResponse.json({ authenticated: false, hasPasskey: false, subject: null }, { status: 200 });
    }

    const owner = await db.query.users.findFirst({
      where: (u, { ilike }) => ilike(u.walletAddress, canonicalAddress),
      columns: { id: true },
    });
    if (!owner) {
      return NextResponse.json(
        { authenticated: true, hasPasskey: false, subject: canonicalAddress },
        { status: 200 },
      );
    }

    const link = await db.query.passkeyIdentityLinks.findFirst({
      where: (t, { eq, and, isNull }) => and(eq(t.userId, owner.id), isNull(t.revokedAt)),
      columns: { id: true },
    });

    return NextResponse.json(
      { authenticated: true, hasPasskey: Boolean(link), subject: owner.id },
      { status: 200 },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno';
    console.error('[PasskeyStatus] Error:', message);
    return NextResponse.json({ authenticated: false, hasPasskey: false, subject: null }, { status: 500 });
  }
}
