import { NextResponse } from "next/server";
import { getAuth } from "@saasfly/auth-sdk";
import { headers } from "next/headers";
import { sql, db } from '@saasfly/db-core';
import { normalizePlatformRole } from "@/lib/roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request) {
  try {
    // Prefer JWT session
    const auth = await getAuth();
    let walletAddress = auth.isVerified && auth.session?.address ? auth.session.address : null;
    const verifiedSession = Boolean(walletAddress);

    if (!walletAddress) {
      // En producción la identidad de esta ruta sólo puede venir de un JWT
      // verificado. Los headers de wallet son pistas de cliente y quedan
      // limitados a desarrollo local para no permitir enumeración/impersonación.
      if (process.env.NODE_ENV !== 'production') {
        const requestHeaders = await headers();
        const headerWallet = requestHeaders.get('x-thirdweb-address') ??
          requestHeaders.get('x-wallet-address') ??
          requestHeaders.get('x-user-address');
        if (headerWallet) walletAddress = headerWallet.toLowerCase().trim();
      }
    }

    if (!walletAddress) {
      return NextResponse.json({
        message: "No wallet address provided",
        hasSession: false,
        address: null
      }, { status: 200 });
    }

    // Validate wallet format
    if (!walletAddress.startsWith('0x') || walletAddress.length !== 42) {
      return NextResponse.json({
        message: "Invalid wallet address format",
        hasSession: false,
        address: null
      }, { status: 400 });
    }

    // Check if user exists in database
    const users = await db.execute(sql`
      SELECT "id", "name", "email", "image", "walletAddress", "role",
             "connectionCount", "lastConnectionAt", "createdAt",
             "kycLevel", "kycCompleted", "kycData",
             "access_cohort" as "accessCohort", "benefits_tier" as "benefitsTier"
      FROM "users"
      WHERE LOWER("walletAddress") = LOWER(${walletAddress})
    `);

    const user = users[0];

    if (!user) {
      return NextResponse.json({
        message: "User not found",
        hasSession: false,
        address: null
      }, { status: 404 });
    }

    // Check if user is admin
    const adminResults = await db.execute(sql`
      SELECT COUNT(*) as count FROM "administrators"
      WHERE LOWER("wallet_address") = LOWER(${walletAddress})
    `);
    const isAdmin = Number(adminResults[0]?.count || 0) > 0;
    const isSuperAdmin = walletAddress.toLowerCase() === '0x00c9f7ee6d1808c09b61e561af6c787060bfe7c9';

    let role = normalizePlatformRole('applicant');
    if (verifiedSession && (isAdmin || isSuperAdmin)) {
      role = normalizePlatformRole("admin");
    } else if (verifiedSession && user.role) {
      role = normalizePlatformRole(user.role);
    } else {
      // Check if user has projects
      const projects = await db.execute(sql`
        SELECT COUNT(*) as count FROM "projects"
        WHERE LOWER("applicant_wallet_address") = LOWER(${walletAddress})
      `);
      if (Number(projects[0]?.count || 0) > 0) {
        role = "applicant";
      }
    }

    return NextResponse.json({
      ...user,
      role,
      hasSession: true,
      address: walletAddress
    });

  } catch (error) {
    console.error("💥 [Auth Session API] Error:", error);

    // Check if it's a quota issue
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
        hasSession: false,
        address: null,
        quotaExceeded: true
      }, { status: 503 });
    }

    return NextResponse.json({
      message: "Internal server error",
      error: error instanceof Error ? error.message : "Unknown error",
      hasSession: false,
      address: null
    }, { status: 500 });
  }
}
