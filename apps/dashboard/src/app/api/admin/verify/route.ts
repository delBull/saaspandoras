import { NextResponse } from "next/server";
import { getAuth, isAdmin } from "@saasfly/auth-sdk";
import { SUPER_ADMIN_WALLET } from "@saasfly/auth-sdk";
import { withTimeout } from "@/lib/access/resilience";

// ⚠️ EXPLICITAMENTE USAR Node.js RUNTIME para APIs que usan PostgreSQL
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = Math.random().toString(36).substring(7);
  try {
    console.log(`🔍 [${requestId}] Admin API: Starting GET /api/admin/verify...`);
    // Solo una sesión JWT verificada puede acreditar wallet (header/cookie no bastan).
    const { session, isVerified } = await getAuth(request.headers);
    const address = isVerified ? session?.address?.toLowerCase() : null;

    const userIsSuperAdmin = Boolean(address) && address === SUPER_ADMIN_WALLET.toLowerCase();

    let userIsAdmin = false;
    if (address) {
      userIsAdmin = await withTimeout(isAdmin(address), 1500, false);
    }

    return NextResponse.json({ isAdmin: userIsAdmin, isSuperAdmin: userIsSuperAdmin });
  } catch (error) {
    console.error("💥 CRITICAL ERROR in /api/admin/verify:", error);

    if (error instanceof Error && (
      error.message.includes('quota') ||
      error.message.includes('limit') ||
      error.message.includes('exceeded') ||
      error.message.includes('rate limit') ||
      error.message.includes('too many') ||
      error.message.includes('connection pool') ||
      error.message.includes('timeout')
    )) {
      return NextResponse.json({
        message: "Database quota exceeded",
        error: "Your database plan has reached its data transfer limit.",
        quotaExceeded: true
      }, { status: 503 });
    }

    return NextResponse.json({ isAdmin: false, isSuperAdmin: false }, { status: 500 });
  }
}
