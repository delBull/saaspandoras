import { NextResponse } from 'next/server';
import { db, portalPasskeyLinks } from '@saasfly/db-core';
import { validatePortalSession } from '@saasfly/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PORTAL_SESSION_COOKIE = 'pandoras_portal_session';

/**
 * Estado de passkey del tenant en el portal (para la alerta in-app del portal).
 * Sólo responde con cookie de portal válida; no expone tokens.
 */
export async function GET(request: Request) {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const cookieMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${PORTAL_SESSION_COOKIE}=([^;]+)`));
    const sessionToken = cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1]) : '';

    let session: Awaited<ReturnType<typeof validatePortalSession>> = null;
    try {
      session = await validatePortalSession(sessionToken);
    } catch {
      session = null;
    }
    if (!session) {
      return NextResponse.json({ authenticated: false, hasPasskey: false, subject: null }, { status: 200 });
    }

    const installedProductId = String(session.installedProductId);
    const link = await db.query.portalPasskeyLinks.findFirst({
      where: (t, { eq, and, isNull }) => and(
        eq(t.installedProductId, installedProductId),
        isNull(t.revokedAt),
      ),
      columns: { id: true },
    });

    return NextResponse.json(
      { authenticated: true, hasPasskey: Boolean(link), subject: installedProductId },
      { status: 200 },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno';
    console.error('[PortalPasskeyStatus] Error:', message);
    return NextResponse.json({ authenticated: false, hasPasskey: false, subject: null }, { status: 500 });
  }
}
