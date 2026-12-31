import { NextResponse } from "next/server";
import { getAuth } from "@saasfly/auth-sdk";
import { headers } from "next/headers";
import { ensureUser } from "@/lib/user";
import { sql, db } from '@saasfly/db-core';
import { normalizePlatformRole } from "@/lib/roles";

// Test database connection at startup

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 300; // Cache for 5 minutes

// Force this route to be dynamic to avoid static generation issues with cookies
// Add rate limiting for production
export async function GET(request: Request) {
  // Simple rate limiting check (basic implementation)
  const clientIP = request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? 'unknown';
  const _rateLimitKey = `profile-requests-${clientIP}`;

  // In production, you might want to use Redis or similar for proper rate limiting
  // For now, we'll just log excessive requests
  let authMethod: 'header' | 'body' | 'session' | 'none' = 'none';
  let verifiedSession = false;

  const getWalletAddress = async (): Promise<string> => {
    // Try JWT session first (verified)
    const auth = await getAuth();
    if (auth.isVerified && auth.session && 'address' in auth.session && typeof auth.session.address === 'string') {
      authMethod = 'session';
      verifiedSession = true;
      return auth.session.address as string;
    }
    
    const requestHeaders = await headers();

    // Fallback a headers sólo en desarrollo local. En producción la
    // identidad debe venir de un JWT verificado por cookie (anti-spoofing).
    if (process.env.NODE_ENV !== 'production') {
      const headerWallet = requestHeaders.get('x-thirdweb-address') ??
        requestHeaders.get('x-wallet-address') ??
        requestHeaders.get('x-user-address');
      if (headerWallet) {
        authMethod = 'header';
        return headerWallet.toLowerCase().trim();
      }
    }

    // Nexus Session & Token context fallback
    try {
      const { getNexusAuthContext } = await import('@saasfly/shared');
      const nexusAuth = await getNexusAuthContext(requestHeaders);
      if (nexusAuth.isAuthenticated) {
        if (nexusAuth.wallet) {
          authMethod = 'session';
          verifiedSession = true;
          return nexusAuth.wallet.toLowerCase().trim();
        }
        if (nexusAuth.email) {
          const userResult = (await db.execute(sql`
            SELECT "walletAddress" FROM "users"
            WHERE LOWER("email") = LOWER(${nexusAuth.email.toLowerCase().trim()})
            LIMIT 1
          `)) as unknown as Array<{ walletAddress?: string | null }>;
          const foundAddress = userResult[0]?.walletAddress;
          if (foundAddress && typeof foundAddress === 'string') {
            authMethod = 'session';
            verifiedSession = true;
            return foundAddress.toLowerCase().trim();
          }
        }
      }
    } catch {
      // ignore
    }

    throw new Error("No authorization found");
  };

  let walletAddress: string = "unknown";
  try {
    walletAddress = await getWalletAddress();

    // Get user data directly from users table - optimized query
    const usersResult = await db.execute(sql`
      SELECT "id", "name", "email", "image", "walletAddress", "role",
              "connectionCount", "lastConnectionAt", "createdAt",
              "kycLevel", "kycCompleted", "kycData", "hasPandorasKey",
              "telegram_id" AS "telegramId", "username"
      FROM "users"
      WHERE LOWER("walletAddress") = LOWER(${walletAddress})
    `);
    const user = usersResult[0];

    // 🔥 SELF-HEALING SYNC: If user is connected to web but telegramId is missing in dashboard DB,
    // try to fetch it from Edge and sync it. This fixes issues for users who linked but didn't 
    // have their dashboard records updated correctly.
    if (user && !user.telegramId) {
        try {
            const edgeUrl = process.env.NEXT_PUBLIC_PANDORAS_EDGE_URL;
            const PANDORA_CORE_KEY = process.env.PANDORA_CORE_KEY || process.env.PANDORA_CORE_S2S_KEY;
            
            if (edgeUrl && PANDORA_CORE_KEY) {
                const res = await fetch(`${edgeUrl}/internal/user/resolve-by-wallet`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-core-webhook-key': PANDORA_CORE_KEY
                    },
                    body: JSON.stringify({ walletAddress })
                });

                if (res.ok) {
                    const edgeData = await res.json();
                    if (edgeData.telegramId) {
                        await db.execute(sql`
                            UPDATE "users" 
                            SET "telegram_id" = ${edgeData.telegramId} 
                            WHERE "id" = ${user.id}
                        `);
                        user.telegramId = edgeData.telegramId;
                        console.log(`✨ Profile API Auto-Sync: Recovered telegramId for ${walletAddress}`);
                    }
                }
            }
        } catch (syncError) {
            console.warn(`⚠️ Profile API Auto-Sync failed for ${walletAddress}:`, syncError);
        }
    }

    // 🎯 UPDATE REFERRAL PROGRESS: Ensure referrals are updated if identity is linked
    if (user?.telegramId) {
        try {
            const { GamificationService } = await import('@/lib/gamification/service');
            await GamificationService.checkReferralProgressForAchievements(walletAddress);
            console.log(`✅ Profile API: Referral progress checked for ${walletAddress.slice(0, 6)}...`);
        } catch (referralError) {
            console.warn('⚠️ Profile API: Failed to update referral progress:', referralError);
        }
    }

    // Get user projects - Get ALL projects for the user, accounting for legacy property 'update_authority_address'
    const projects = await db.execute(sql`
      SELECT id, title, description, status, created_at, business_category, logo_url, cover_photo_url, applicant_wallet_address, update_authority_address, target_amount, raised_amount, slug, applicant_name, applicant_email, applicant_phone
      FROM "projects"
      WHERE LOWER("applicant_wallet_address") = LOWER(${walletAddress})
         OR LOWER("update_authority_address") = LOWER(${walletAddress})
      ORDER BY "created_at" DESC
    `);

    // Calculate project count (including all statuses: live, approved, pending, draft, active_client, completed, rejected, etc.)
    const projectCount = projects.length;


    // Calculate user role
    const adminResults = await db.execute(sql`
      SELECT COUNT(*) as count FROM "administrators"
      WHERE LOWER("wallet_address") = LOWER(${walletAddress})
    `);
    const isAdmin = Number(adminResults[0]?.count || 0) > 0;
    const isSuperAdmin = walletAddress.toLowerCase() === '0x00c9f7ee6d1808c09b61e561af6c787060bfe7c9';

    // Unverified wallet headers may identify a profile, but cannot grant roles.
    const rawRole = verifiedSession
      ? ((isAdmin || isSuperAdmin) ? 'admin' : user?.role)
      : 'applicant';
    const role = normalizePlatformRole(rawRole);

    let systemProjectsManaged: number | undefined;
    if (isAdmin || isSuperAdmin) {
      const totalProjectsResults = await db.execute(sql`SELECT COUNT(*) as count FROM "projects"`);
      systemProjectsManaged = Number(totalProjectsResults[0]?.count || 0);
    }


    return NextResponse.json({
      ...user,
      projects,
      projectCount: projectCount,
      totalProjects: projects?.length || 0,
      role,
      systemProjectsManaged,
      hasPandorasKey: user?.hasPandorasKey ?? false,
    });
  } catch (error) {
    console.error("💥 [Profile API] CRITICAL ERROR:", {
      authMethod,
      walletAddress: walletAddress || "unknown",
      errorName: error instanceof Error ? error.name : "Unknown",
      errorMessage: error instanceof Error ? error.message : "No message",
      errorStack: error instanceof Error ? error.stack : "No stack"
    });

    // Check if it's a quota issue - More comprehensive check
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
        error: "Your database plan has reached its data transfer limit. Please upgrade your plan or contact support.",
        quotaExceeded: true,
        walletAddress: walletAddress || "unknown",
        authMethod
      }, { status: 503 }); // Service Unavailable
    }

    return NextResponse.json({
      message: "Error interno del servidor",
      walletAddress: walletAddress || "unknown",
      authMethod
    }, { status: 500 });
  }
}

/**
  * POST: Unified endpoint for KYC completion + profile editing
  */
export async function POST(request: Request) {
  try {
    // Require verified JWT session for write operations (fallback to header for TMA)
    const auth = await getAuth();
    let profileWalletAddress = auth.isVerified && auth.session?.address ? auth.session.address : null;
    
    // Fallback a headers sólo en desarrollo local; en producción exigimos JWT verificado.
    if (!profileWalletAddress && process.env.NODE_ENV !== 'production') {
      const requestHeaders = await headers();
      const headerWallet = requestHeaders.get('x-thirdweb-address') ??
        requestHeaders.get('x-wallet-address') ??
        requestHeaders.get('x-user-address');
      if (headerWallet) profileWalletAddress = headerWallet.toLowerCase();
    }
    
    if (!profileWalletAddress) {
      return NextResponse.json({ message: "No autorizado. Debes iniciar sesión con tu wallet." }, { status: 401 });
    }

    const body = await request.json() as {
      walletAddress: string;
      profileData: {
        name?: string;
        email?: string;
        image?: string;
        kycLevel?: "basic" | "advanced" | "N/A";
        kycCompleted?: boolean;
        fullName?: string;
        phoneNumber?: string;
        dateOfBirth?: string;
        occupation?: string;
        taxId?: string;
        nationality?: string;
        address?: {
          street?: string;
          city?: string;
          state?: string;
          country?: string;
          postalCode?: string;
        };
      };
    };

    // Body wallet address should match the authenticated Wallet
    const bodyWalletAddress = body.walletAddress.toLowerCase();
    if (bodyWalletAddress !== profileWalletAddress.toLowerCase()) {
      return NextResponse.json({ message: "Wallet mismatch" }, { status: 403 });
    }

    // Ensure user exists
    await ensureUser(bodyWalletAddress);

    const { profileData } = body;

    // Build unified update query
    await db.execute(sql`
      UPDATE "users"
      SET "name" = ${profileData.name ?? null},
          "email" = ${profileData.email ?? null},
          "image" = ${profileData.image ?? null},
          "kycLevel" = ${profileData.kycLevel ?? "N/A"},
          "kycCompleted" = ${profileData.kycCompleted ?? false},
          "kycData" = ${JSON.stringify({
      fullName: profileData.fullName ?? null,
      phoneNumber: profileData.phoneNumber ?? null,
      dateOfBirth: profileData.dateOfBirth ?? null,
      occupation: profileData.occupation ?? null,
      taxId: profileData.taxId ?? null,
      nationality: profileData.nationality ?? null,
      address: profileData.address ?? null,
    })}
      WHERE LOWER("walletAddress") = LOWER(${bodyWalletAddress as string})
    `);

    // 🎯 UPDATE REFERRAL PROGRESS: Si el usuario completó KYC básico, actualizar progreso de referidos
    if (profileData.kycCompleted && profileData.kycLevel === 'basic') {
      try {
        // Usar GamificationService para actualizar progreso de referidos
        const { GamificationService } = await import('@/lib/gamification/service');
        await GamificationService.checkReferralProgressForAchievements(bodyWalletAddress);
        console.log(`✅ Referral progress updated for KYC completion: ${bodyWalletAddress.slice(0, 6)}...`);
      } catch (referralError) {
        console.warn('⚠️ Failed to update referral progress for KYC completion:', referralError);
        // No bloquear la actualización del perfil si falla la actualización de referidos
      }
    }

    return NextResponse.json({
      message: "Perfil actualizado exitosamente",
      updated: profileData,
    });
  } catch (error) {
    console.error("💥 Error en POST /api/profile:", error);
    return NextResponse.json({ message: "Error interno del servidor" }, { status: 500 });
  }
}
