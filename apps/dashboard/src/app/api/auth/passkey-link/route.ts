import { NextResponse } from 'next/server';
import { verifySignature } from 'thirdweb/auth';
import { client } from '@saasfly/shared/thirdweb-client';
import { db, authChallenges, passkeyIdentityLinks, securityEvents } from '@saasfly/db-core';
import { eq, and, gt, isNull } from '@saasfly/db-core';
import { getAuth } from '@saasfly/auth-sdk';

export const runtime = 'nodejs';

/**
 * Vincula una wallet-passkey nueva a la cuenta canónica ya autenticada.
 *
 * Requiere:
 *  - sesión dashboard verificada por JWT (no headers de wallet);
 *  - firma SIWE de la wallet passkey sobre un nonce de un solo uso;
 *  - que la wallet passkey no pertenezca ya a otro usuario canónico.
 */
export async function POST(request: Request) {
  try {
    const auth = await getAuth(request.headers);
    const canonicalAddress = auth.isVerified ? auth.session?.address?.toLowerCase() : null;
    if (!canonicalAddress) {
      return NextResponse.json({ error: 'Sesión verificada requerida' }, { status: 401 });
    }

    const owner = await db.query.users.findFirst({
      where: (u, { ilike }) => ilike(u.walletAddress, canonicalAddress),
      columns: { id: true, walletAddress: true },
    });
    if (!owner) {
      return NextResponse.json({ error: 'Usuario canónico no encontrado' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const address = String(body?.address || '').toLowerCase();
    const payload = body?.payload || {};
    const signature = body?.signature;

    if (!/^0x[a-f0-9]{40}$/.test(address) || !payload?.message || !payload?.nonce || !signature) {
      return NextResponse.json({ error: 'Payload de vinculación incompleto' }, { status: 400 });
    }
    if (!String(payload.message).includes("Pandora's passkey link")) {
      return NextResponse.json({ error: 'Mensaje de vinculación inválido' }, { status: 400 });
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

    // No permitir robar una wallet que ya es la identidad canónica de otro usuario.
    const existingOwner = await db.query.users.findFirst({
      where: (u, { ilike }) => ilike(u.walletAddress, address),
      columns: { id: true },
    });
    if (existingOwner && existingOwner.id !== owner.id) {
      return NextResponse.json({ error: 'Esa passkey ya pertenece a otra cuenta' }, { status: 409 });
    }

    // La passkey se crea con rpId = hostname actual (dash/admin/nexus son
    // credenciales distintas). Se guarda el host para que la alerta in-app sepa
    // si ESTA superficie ya tiene passkey.
    const rawHost = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
    const firstHost = (rawHost.split(',')[0] ?? '').trim();
    const rpDomain = (firstHost.split(':')[0] ?? '').toLowerCase() || null;

    const existingLink = await db.query.passkeyIdentityLinks.findFirst({
      where: (t, { eq }) => eq(t.passkeyWallet, address),
    });
    if (existingLink && existingLink.userId !== owner.id) {
      return NextResponse.json({ error: 'Esa passkey ya está vinculada a otra cuenta' }, { status: 409 });
    }
    if (existingLink) {
      await db.update(passkeyIdentityLinks)
        .set({ userId: owner.id, revokedAt: null, rpDomain })
        .where(eq(passkeyIdentityLinks.id, existingLink.id));
    } else {
      await db.insert(passkeyIdentityLinks).values({
        passkeyWallet: address,
        userId: owner.id,
        rpDomain,
      });
    }

    await db.insert(securityEvents).values({
      userId: owner.id,
      type: 'LINK',
      metadata: { provider: 'passkey', passkeyWallet: address, linkedBy: canonicalAddress },
      ip: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    }).catch(() => null);

    return NextResponse.json({ success: true, passkeyWallet: address });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno';
    console.error('[PasskeyLink] Error:', message);
    return NextResponse.json({ error: 'No se pudo vincular la passkey' }, { status: 500 });
  }
}
