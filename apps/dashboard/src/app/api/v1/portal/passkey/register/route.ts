import { NextResponse } from 'next/server';
import { verifySignature } from 'thirdweb/auth';
import { client } from '@saasfly/shared/thirdweb-client';
import {
  db,
  authChallenges,
  portalPasskeyLinks,
  installedProducts,
} from '@saasfly/db-core';
import { eq, and, gt } from '@saasfly/db-core';
import { validatePortalSession } from '@saasfly/shared';

export const runtime = 'nodejs';

const PORTAL_SESSION_COOKIE = 'pandoras_portal_session';

/**
 * Registra una passkey (wallet in-app de thirdweb) para el tenant del portal
 * que ya tiene sesión válida por magic link. La prueba es SIWE + nonce.
 */
export async function POST(request: Request) {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const cookieMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${PORTAL_SESSION_COOKIE}=([^;]+)`));
    const sessionToken = cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1]) : '';
    const session = await validatePortalSession(sessionToken);
    if (!session) {
      return NextResponse.json({ error: 'Sesión de portal requerida' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const address = String(body?.address || '').toLowerCase();
    const payload = body?.payload || {};
    const signature = body?.signature;

    if (!/^0x[a-f0-9]{40}$/.test(address) || !payload?.message || !payload?.nonce || !signature) {
      return NextResponse.json({ error: 'Payload de passkey incompleto' }, { status: 400 });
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

    const existing = await db.query.portalPasskeyLinks.findFirst({
      where: (t, { eq }) => eq(t.walletAddress, address),
    });
    if (existing) {
      await db.update(portalPasskeyLinks)
        .set({
          installedProductId: String(session.installedProductId),
          projectId: session.projectId,
          product: session.product || 'HERMES',
          revokedAt: null,
        })
        .where(eq(portalPasskeyLinks.id, existing.id));
    } else {
      await db.insert(portalPasskeyLinks).values({
        walletAddress: address,
        installedProductId: String(session.installedProductId),
        projectId: session.projectId,
        product: session.product || 'HERMES',
      });
    }

    // Si el tenant tiene fila real de installed_products, dejamos constancia
    // del último enrolamiento en config (sin guardar secretos).
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(session.installedProductId));
    if (isUuid) {
      const installed = await db.query.installedProducts.findFirst({
        where: eq(installedProducts.id, String(session.installedProductId)),
        columns: { id: true, config: true },
      }).catch(() => null);
      if (installed) {
        const config = (installed.config && typeof installed.config === 'object') ? installed.config as Record<string, unknown> : {};
        await db.update(installedProducts)
          .set({
            config: { ...config, passkeyEnabledAt: new Date().toISOString() },
            updatedAt: new Date(),
          })
          .where(eq(installedProducts.id, installed.id))
          .catch(() => null);
      }
    }

    return NextResponse.json({ success: true, walletAddress: address });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno';
    console.error('[PortalPasskeyRegister] Error:', message);
    return NextResponse.json({ error: 'No se pudo activar la passkey' }, { status: 500 });
  }
}
