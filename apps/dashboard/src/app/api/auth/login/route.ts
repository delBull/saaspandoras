
import { NextResponse } from "next/server";
import { verifySignature } from "thirdweb/auth";
import { client } from "@saasfly/shared/thirdweb-client";
import { db } from "@saasfly/db-core";
import { authChallenges, users, sessions, securityEvents } from "@saasfly/db-core";
import { eq, and, gt, sql } from "@saasfly/db-core";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { getContract, readContract } from "thirdweb";
import { config } from "@/config";
import { PANDORAS_KEY_ABI } from "@/lib/pandoras-key-abi";
import crypto from "crypto";

export const runtime = "nodejs";

/**
 * 🚨 CRITICAL AUTHENTICATION ROUTE 🚨
 * ============================================================================
 * WARNING: DO NOT MODIFY THE SIWE VERIFICATION LOGIC.
 * 
 * This route verifies the EIP-4361 (SIWE) signature. 
 * Because the frontend uses EIP-7702 (Gas Sponsorship), the `signature` here 
 * is signed by the EOA, NOT a Smart Account.
 * 
 * If you change the verification method to expect an ERC-1271 Smart Wallet 
 * signature, ALL SOCIAL LOGINS WILL FAIL with a 401 Unauthorized error.
 * ============================================================================
 */
export async function POST(request: Request) {
    const isProd = process.env.NODE_ENV === "production";
    try {
        console.log("🔐 [LOGIN] ========== REQUEST RECEIVED ==========");
        const body = await request.json();
        const { payload, signature } = body;
        console.log("🔐 [LOGIN] Body keys:", Object.keys(body));
        console.log("🔐 [LOGIN] Origin:", request.headers.get("origin"));

        // 1. Validate Structure
        if (!payload || !signature) {
            return NextResponse.json({ error: "Missing payload or signature" }, { status: 400 });
        }

        const {
            domain,
            address,
            uri,
            chainId,
            nonce,
            expirationTime,
            message,
        } = payload;

        console.log("🔹 Login Request Received");
        console.log(`🔐 Login Attempt: ${address}`);
        console.log(`📦 Payload Domain: ${domain}, Setup Domain: ${config.domain}`);

        if (!message) {
            return NextResponse.json({ error: "Missing SIWE message" }, { status: 400 });
        }

        // Domain Check (binding SIWE estricto: solo dominios canónicos; preview/dev pueden usar vercel.app)
        const isLocalDev = process.env.NODE_ENV !== "production";
        const isPreviewOrDev = isLocalDev || process.env.VERCEL_ENV === "preview";

        const hostHeader = request.headers.get("host")?.split(":")[0];
        const isPandorasDomain = domain === "pandoras.finance" || domain.endsWith(".pandoras.finance") || domain === "pandoras.org" || domain.endsWith(".pandoras.org");
        const allowedDomains = [
            config.domain,
            "dash.pandoras.finance",
            "staging.dash.pandoras.finance",
            "app.pandoras.org",
            "app.pandoras.finance",
            "nexus.pandoras.finance",
            "admin.pandoras.finance",
            "staging.admin.pandoras.finance",
            ...(isPreviewOrDev ? [hostHeader] : []),
        ].filter(Boolean);

        const domainAllowed =
            allowedDomains.includes(domain) ||
            (!isLocalDev && isPandorasDomain) ||
            (isPreviewOrDev && typeof domain === "string" && domain.endsWith(".vercel.app"));
        if (!domainAllowed) {
            console.error(`❌ [Login] Domain mismatch: got ${domain}`);
            return NextResponse.json({ error: "Invalid domain" }, { status: 401 });
        }

        // URI Check
        const originHeader = request.headers.get("origin");
        const allowedUris = [
            config.origin,
            "https://dash.pandoras.finance",
            "https://staging.dash.pandoras.finance",
            "https://app.pandoras.org",
            "https://nexus.pandoras.finance",
            "https://admin.pandoras.finance",
            "https://staging.admin.pandoras.finance",
            ...(isPreviewOrDev ? [originHeader] : []),
        ].filter(Boolean);
        let uriHost = "";
        try { uriHost = new URL(uri).hostname; } catch { uriHost = uri; }
        const isPandorasUri = !isLocalDev && (uriHost === "pandoras.finance" || uriHost.endsWith(".pandoras.finance") || uriHost === "pandoras.org" || uriHost.endsWith(".pandoras.org"));
        const uriAllowed =
            allowedUris.includes(uri) ||
            isPandorasUri ||
            (isPreviewOrDev && typeof uri === "string" && uri.includes(".vercel.app"));
        if (!uriAllowed) {
            console.error(`❌ [Login] URI mismatch: got ${uri}`);
            return NextResponse.json({ error: "Invalid URI" }, { status: 401 });
        }

        // Chain ID Check
        const allowedChains = [config.chain.id, 1, 8453, 11155111, 137];
        if (!allowedChains.includes(chainId)) {
            console.error(`❌ [Login] Chain ID mismatch: expected ${config.chain.id}, got ${chainId}`);
            // We just warn, we don't block. SIWE chainId is just the active wallet chain.
            console.warn("⚠️ Allowing login despite chainId mismatch.");
        }

        // Expiration Check
        const now = new Date();
        if (new Date(expirationTime) < now) {
            return NextResponse.json({ error: "Signature expired" }, { status: 401 });
        }

        // 3. Verify Signature (Strict)
        const isValid = await verifySignature({
            client,
            message: message,
            signature,
            address,
        });

        if (!isValid) {
            console.error("❌ [LOGIN] Step 3: Signature verification FAILED");
            return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
        }
        console.log("✅ [LOGIN] Step 3: Signature verified");

        // 4. Nonce Validation (DB) — ligado a la wallet que firma (anti-replay/phishing)
        if (typeof nonce !== "string" || nonce.length < 8 || typeof address !== "string") {
            return NextResponse.json({ error: "Invalid nonce or address" }, { status: 401 });
        }
        const challenge = await db.query.authChallenges.findFirst({
            where: and(
                eq(authChallenges.nonce, nonce),
                eq(authChallenges.address, address.toLowerCase()),
                gt(authChallenges.expiresAt, now)
            )
        });

        if (!challenge) {
            console.error("❌ [LOGIN] Step 4: Nonce not found, expired, or address mismatch in DB");
            return NextResponse.json({ error: "Invalid or expired nonce" }, { status: 401 });
        }
        console.log("✅ [LOGIN] Step 4: Nonce validated");

        // 5. Invalidate Nonce
        await db.delete(authChallenges).where(eq(authChallenges.nonce, nonce));

        // 5.1 Passkey link: una wallet creada con passkey puede apuntar a una
        // cuenta canónica existente. La firma sigue siendo de la wallet passkey,
        // pero la sesión y los permisos se resuelven contra el usuario original.
        let walletAddress = address.toLowerCase();
        try {
            const link = await db.query.passkeyIdentityLinks.findFirst({
                where: (t, { eq, and, isNull }) => and(
                    eq(t.passkeyWallet, walletAddress),
                    isNull(t.revokedAt),
                ),
            });
            if (link?.userId) {
                const target = await db.query.users.findFirst({
                    where: (u, { eq }) => eq(u.id, link.userId),
                    columns: { id: true, walletAddress: true },
                });
                if (target?.walletAddress) {
                    walletAddress = target.walletAddress.toLowerCase();
                    console.log(`🔗 [LOGIN] Passkey wallet linked to canonical user ${target.id}`);
                }
            }
        } catch (linkErr) {
            console.warn("⚠️ [LOGIN] Passkey link lookup failed (non-blocking):", linkErr);
        }

        // 6. Gate Check (Server-Side)
        const contract = getContract({
            client,
            chain: config.chain,
            address: config.nftContractAddress,
            abi: PANDORAS_KEY_ABI
        });

        let hasAccess = false;
        try {
            hasAccess = await readContract({
                contract,
                method: "isGateHolder",
                params: [walletAddress]
            });
        } catch (e) {
            console.error("Gate check error:", e);
            hasAccess = false;
        }

        // 🛡️ RBAC / Admin & Whitelist Bypass Guard
        const { isAdmin } = await import("@saasfly/auth-sdk");
        const userIsAdmin = await isAdmin(walletAddress).catch(() => false);
        if (userIsAdmin) {
            hasAccess = true;
            console.log("👑 [LOGIN] Admin identity detected, granting elite access bypass.");
        }

        console.log("🔐 [LOGIN] Gate Check:", hasAccess ? "GRANTED" : "DENIED");

        // 7. Upsert User & Session (Hardened with Retry to handle ECONNRESET)
        const { reconstructPEM } = await import("@saasfly/auth-sdk");
        const { withRetry } = await import('@saasfly/db-core');
        console.log("🛠️ [LOGIN] Generating session IDs...");
        const sid = crypto.randomUUID();
        const ip = request.headers.get("x-forwarded-for") || "unknown";
        const userAgent = request.headers.get("user-agent") || "unknown";
        let userId = "";

        // 7. Simplified User & Session Creation (Reliable Mode)
        const existingUsers = await db.query.users.findMany({
            where: (users, { ilike }) => ilike(users.walletAddress, walletAddress),
            limit: 1
        });

        const userRecord = existingUsers[0];
        if (userRecord) {
            userId = userRecord.id;
            const currentCount = userRecord.connectionCount || 0;
            await db.update(users)
                .set({
                    lastConnectionAt: now,
                    updatedAt: now,
                    connectionCount: currentCount + 1,
                    hasPandorasKey: hasAccess,
                    walletVerified: true 
                })
                .where(eq(users.id, userId));
        } else {
            userId = crypto.randomUUID();
            await db.insert(users).values({
                id: userId,
                walletAddress,
                connectionCount: 1,
                lastConnectionAt: now,
                createdAt: now,
                updatedAt: now,
                hasPandorasKey: hasAccess,
                walletVerified: true,
                acquisitionSource: "thirdweb_auth"
            });
            console.log(`🆕 User created with unified ID: ${userId}`);
        }

        console.log(`✅ [LOGIN] Session ${sid} created for user ${userId}`);

        // 🧠 Ritual v2: Auto-Ritual Logic (Optimistic Entrance)
        // If the user hasn't completed the ritual, check if they are a Narai lead
        if (!userRecord?.ritualCompletedAt) {
            try {
                const leadMatch = await db.query.marketingLeads.findFirst({
                    where: (leads, { eq, and, or }) => and(
                        eq(leads.walletAddress, walletAddress),
                        or(
                            eq(leads.intent, 'invest'),
                            eq(leads.intent, 'whitelist')
                        )
                    )
                });

                if (leadMatch) {
                    console.log(`✨ [Ritual v2] Auto-activating access for Narai Lead: ${walletAddress}`);
                    await db.update(users)
                        .set({ ritualCompletedAt: now, hasPandorasKey: true })
                        .where(eq(users.id, userId));
                    
                    // Force access flag for the JWT token
                    hasAccess = true; 
                }
            } catch (err) {
                console.warn("⚠️ [Ritual v2] Auto-activation failed:", err);
            }
        }

        // 🧬 Phase 89: Growth Engine - High Intent Capture
        // Trigger a WALLET_CONNECTED event for the Growth OS immediately upon successful Ritual entrance.
        try {
            console.log(`📡 [LOGIN] Triggering WALLET_CONNECTED for ${walletAddress}...`);
            // We use the internal events endpoint to notify the Growth Engine
            // This happens in the background (fire and forget)
            const origin = new URL(request.url).origin;
            fetch(`${origin}/api/v1/marketing/events`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    event: 'WALLET_CONNECTED',
                    walletAddress: walletAddress,
                    userId,
                    metadata: {
                        source: 'ritual_auth',
                        hasAccess,
                        ip,
                        userAgent
                    }
                })
            }).catch(e => console.warn("⚠️ [LOGIN] Growth Event Trigger Failed (Non-blocking):", e.message));
        } catch (e) {
            console.warn("⚠️ [LOGIN] Growth Event Trigger Setup Failed:", e);
        }

        // Persistence
        await db.insert(sessions).values({
            id: sid,
            userId,
            scope: 'web',
            ip,
            userAgent,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
        });

        await db.insert(securityEvents).values({
            userId,
            type: 'LOGIN',
            ip,
            userAgent,
            metadata: { scope: 'web', sid }
        });

        // 9. Issue Scoped JWT with sid - Support RS256 or HS256
        const privateKeyRaw = process.env.JWT_PRIVATE_KEY;
        console.log(`🔑 [LOGIN] Keys Check: PRIVATE=${!!privateKeyRaw} | SECRET=${!!process.env.JWT_SECRET}`);
        const secret = privateKeyRaw || process.env.JWT_SECRET;
        
        if (!secret) {
            console.error("❌ CRITICAL: JWT_PRIVATE_KEY (or JWT_SECRET) is not defined");
            throw new Error("SERVER_CONFIG_ERROR");
        }

            // 🔥 RESILIENT SIGNING ENGINE (Phase 89: Staging Stability)
            let token = "";
            let algorithmUsed: "RS256" | "HS256" = "HS256";
            let signingError: any = null;

            // Attempt 1: RS256 (Preferred)
            if (privateKeyRaw && privateKeyRaw.length > 100) {
                try {
                    const cleanPrivateKey = privateKeyRaw
                        .replace(/^["']|["']$/g, '')
                        .replace(/\\n/g, '\n')
                        .replace(/\r/g, '');
                    
                    const pem = reconstructPEM(cleanPrivateKey, 'PRIVATE');
                    
                    if (pem.includes('-----BEGIN ')) {
                        token = jwt.sign({
                            sub: userId,
                            sid: sid,
                            address: walletAddress,
                            scope: 'web',
                            hasAccess,
                            chainId: config.chain.id,
                            v: parseInt(process.env.JWT_VERSION || "2"),
                            iat: Math.floor(Date.now() / 1000),
                        }, pem, { algorithm: 'RS256', expiresIn: '24h' });
                        
                        algorithmUsed = "RS256";
                        console.log(`✅ [LOGIN] Signed with RS256 (Key Length: ${pem.length})`);
                    }
                } catch (e: any) {
                    console.warn(`⚠️ [LOGIN] RS256 Signing Failed, will attempt HS256: ${e.message}`);
                    signingError = e;
                }
            }

            // Attempt 2: HS256 (Fallback)
            if (!token && process.env.JWT_SECRET) {
                try {
                    token = jwt.sign({
                        sub: userId,
                        sid: sid,
                        address: walletAddress,
                        scope: 'web',
                        hasAccess,
                        chainId: config.chain.id,
                        v: parseInt(process.env.JWT_VERSION || "2"),
                        iat: Math.floor(Date.now() / 1000),
                    }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '24h' });
                    
                    algorithmUsed = "HS256";
                    console.log(`✅ [LOGIN] Signed with HS256 Fallback (Secret Length: ${process.env.JWT_SECRET.length})`);
                } catch (e: any) {
                    console.error(`❌ [LOGIN] HS256 Signing Failed: ${e.message}`);
                    signingError = e;
                }
            }

            if (!token) {
                console.error("❌ [LOGIN] All signing stages EXHAUSTED.");
                throw signingError || new Error("JWT_GENERATION_FAILED");
            }

            const isPreview = process.env.VERCEL_ENV === "preview";
            const isStaging = hostHeader?.includes("staging") || process.env.NEXT_PUBLIC_ENVIRONMENT === "staging";
            
            // 🛡️ BLAST RADIUS ISOLATION: Staging strictly uses host-only cookies to prevent credential leakage
            // to production root domain or untrusted preview environments.
            let cookieDomain: string | undefined = undefined;
            if (isProd && !isPreview && !isStaging) {
                const trustedProdHosts = ["dash.pandoras.finance", "admin.pandoras.finance", "nexus.pandoras.finance"];
                if (hostHeader && (trustedProdHosts.includes(hostHeader) || hostHeader.endsWith(".pandoras.finance"))) {
                    cookieDomain = ".pandoras.finance";
                }
            } else {
                // Host-only cookie for staging, preview, and local development
                cookieDomain = undefined;
            }
            
            console.log(`🍪 [LOGIN] Setting cookies - Domain: ${cookieDomain || 'host-only'} | Environment: ${isStaging ? 'staging' : (isProd ? 'production' : 'development')} | Secure: ${isProd} | SameSite: lax`);

            const cookieStore = await cookies();
            console.log("🔐 [LOGIN] Emitting Production-Ready Session Cookie...");

            const isProduction = process.env.NODE_ENV === "production";

            const baseOptions = {
                httpOnly: true,
                secure: isProduction,
                sameSite: "lax" as const,
                path: "/",
                domain: cookieDomain,
                maxAge: 60 * 60 * 24 
            };

            // 🎯 ONE SOURCE OF TRUTH: __pbox_sid
            await cookieStore.set("__pbox_sid", token, baseOptions);

            // Legacy compatibility (Clear others to avoid confusion)
            await cookieStore.set("auth_token", token, baseOptions);
            await cookieStore.set("pbox_session_v3", token, baseOptions);

            console.log(`✅ [LOGIN] Session cookies emitted (Secure=${isProduction})`);

            console.log("✅ [LOGIN] Dual-session cookies emitted successfully");

            // Invalidate access cache so next access-state read is immediate and accurate
            try {
                const { accessCache } = await import("@/lib/access/resilience");
                const cacheKey = `access:${walletAddress}`;
                // Overwrite cache directly with authenticated positive state
                await accessCache.set(cacheKey, {
                    state: userIsAdmin ? "admin" : (hasAccess ? "has_access" : "wallet_no_access"),
                    authenticated: true,
                    isAdmin: !!userIsAdmin,
                    hasAccess: !!hasAccess,
                    betaOpen: true,
                    ritualEnabled: false,
                    user: {
                        id: userId,
                        address: walletAddress,
                        hasAccess: !!hasAccess,
                        isAdmin: !!userIsAdmin,
                    }
                }, 60);
            } catch (cacheErr) {
                console.warn("⚠️ [LOGIN] accessCache sync non-blocking error:", cacheErr);
            }

            return NextResponse.json({
                success: true,
                hasAccess,
                isAdmin: !!userIsAdmin,
                user: {
                    id: userId,
                    address: walletAddress,
                    role: userIsAdmin ? "admin" : "user",
                    hasAccess,
                    isAdmin: !!userIsAdmin
                }
            });

    } catch (error: any) {
        console.error("❌ [Dashboard /api/auth/login] CRITICAL FAILURE:", error);

        // 🚑 STABILITY FIX: If session insertion failed due to schema mismatch, log specific detail
        if (error.message?.includes('invalid input syntax for type uuid')) {
            console.error("🚨 SCHEMA DRIFT DETECTED: sessions.id expects UUID but DB rejected. Check migrations.");
        }

        let detailedError = "Internal Server Error";
        const status = 500;

        if (error.message === "SERVER_CONFIG_ERROR") {
            detailedError = "Server Configuration Error: Missing Secret";
        } else if (error.message) {
            detailedError = error.message;
        }

        return NextResponse.json({
            error: detailedError,
            details: error instanceof Error ? error.message : String(error)
        }, { status });
    }
}
