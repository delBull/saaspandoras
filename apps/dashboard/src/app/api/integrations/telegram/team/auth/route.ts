/**
 * 🔐 POST /api/integrations/telegram/team/auth
 * apps/dashboard/src/app/api/integrations/telegram/team/auth/route.ts
 *
 * Nexus TMA Authentication Endpoint.
 *
 * Input:  { initData: string }  (Telegram WebApp.initData)
 * Output: { session: NexusTmaSession } with 8-hour TTL
 *
 * Security Chain:
 *   1. Validates Content-Type + body shape.
 *   2. resolveNexusTmaSession() → full HMAC + age + RBAC chain (fail-closed).
 *   3. Returns 200 with session on success.
 *   4. Maps NexusTmaAuthError subclasses to appropriate HTTP status codes.
 *   5. Logs auth events (success + failure) without leaking secrets.
 *
 * Invariants:
 *   - NO session cookies issued — Nexus TMA is stateless; clients store the session.
 *   - NO TELEGRAM_BOT_TOKEN (Hermes) used — only TELEGRAM_TEAM_BOT_TOKEN.
 *   - Raw initData is NEVER logged.
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import {
  resolveNexusTmaSession,
  NexusTmaAuthError,
} from '@/lib/nexus/nexus-tma-auth';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Vida de la sesión emitida para el TMA (7 días, igual que Nexus). */
const SESSION_TTL_HOURS = 168;

export async function POST(req: NextRequest): Promise<NextResponse> {
  // 1. Parse body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body', code: 'INVALID_BODY' },
      { status: 400 }
    );
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    typeof (body as Record<string, unknown>).initData !== 'string' ||
    !(body as Record<string, unknown>).initData
  ) {
    return NextResponse.json(
      { error: 'Missing required field: initData (string)', code: 'MISSING_INIT_DATA' },
      { status: 400 }
    );
  }

  const rawInitData = (body as { initData: string }).initData;

  // 2. Resolve session (fail-closed — all auth errors throw)
  try {
    const session = await resolveNexusTmaSession(rawInitData);

    console.info(
      `[NexusTmaAuth] ✅ Authenticated collaborator #${session.collaboratorId} (${session.role}) ` +
      `with ${session.capabilities.length} capabilities. tgUserId=***`
    );

    // Se emite una sesión NUEVA (token en claro + hash en base). Antes se ponía
    // en la cookie el hash almacenado, y `getNexusAuthContext` lo volvía a
    // hashear: el login pasaba pero todas las llamadas del TMA daban 401.
    const { issueCollaboratorSessionToken } = await import('@saasfly/hermes-core');
    const issued = await issueCollaboratorSessionToken(session.collaboratorId, {
      ttlHours: SESSION_TTL_HOURS,
    });

    if (!issued) {
      throw new Error("Could not issue a session token for the collaborator.");
    }

    const isProd = process.env.NODE_ENV === "production";
    const cookieStore = await cookies();
    
    // Set the unified Nexus token cookie
    cookieStore.set("pandoras_nexus_token", issued.sessionToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_HOURS * 60 * 60,
    });

    return NextResponse.json({ session }, { status: 200 });

  } catch (err: unknown) {
    if (err instanceof NexusTmaAuthError) {
      const level = err.statusCode >= 500 ? 'error' : 'warn';
      console[level](`[NexusTmaAuth] Auth failed: [${err.code}] ${err.message}`);

      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }

    // Unknown error — internal fault
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[NexusTmaAuth] Unexpected error:', message);
    return NextResponse.json(
      { error: 'Internal authentication error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
