import { NextResponse } from 'next/server';
import { getContract, readContract, prepareContractCall, sendTransaction } from "thirdweb";
import { privateKeyToAccount } from "thirdweb/wallets";
import { client } from "@saasfly/shared/thirdweb-client";
import { config } from "@/config";
import { PANDORAS_KEY_ABI } from "@/lib/pandoras-key-abi";
import { db } from "@saasfly/db-core";
import { users } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";

/**
 * POST /api/v1/external-commerce/ensure-pandora-key
 * 
 * "Invisible" Handshake that ensures a user has a Pandora's Key.
 * If missing, it triggers a background sponsored mint.
 */
export async function POST(req: Request) {
    try {
        // Defensive parse — empty body or GET probe should not crash the process
        let body: { wallet?: string; projectId?: string } = {};
        try {
            const text = await req.text();
            if (text && text.trim().length > 0) {
                body = JSON.parse(text);
            }
        } catch (_) {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }
        const { wallet, projectId } = body;

        if (!wallet) {
            return NextResponse.json({ error: 'Missing wallet address' }, { status: 400 });
        }

        const walletLower = wallet.toLowerCase();
        const relayKey = process.env.RELAY_PRIVATE_KEY || process.env.RELAYER_PRIVATE_KEY || process.env.SNARAI_V2_MINTER_PRIVATE_KEY || process.env.PBOX_MINTER_PRIVATE_KEY;
        const accessMinterKey = process.env.PBOX_MINTER_PRIVATE_KEY || process.env.SNARAI_V2_MINTER_PRIVATE_KEY || relayKey;

        // 🧬 Step 0: Resolve Protocol Context (if provided)
        let project: any = null;
        if (projectId) {
            const parsedId = Number(projectId);
            if (!Number.isNaN(parsedId)) {
                project = await db.query.projects.findFirst({
                    where: (projects, { eq }) => eq(projects.id, parsedId)
                });
            } else if (typeof projectId === 'string') {
                project = await db.query.projects.findFirst({
                    where: (projects, { eq }) => eq(projects.slug, projectId)
                });
            }
        }

        // ── 1. GLOBAL ACCESS: PANDORA'S KEY ───────────────────────────────────────
        
        // Check if user already has the key (Fast DB check first)
        const user = await db.query.users.findFirst({
            where: eq(users.walletAddress, walletLower)
        });

        const keyContract = getContract({
            client,
            chain: config.chain,
            address: config.nftContractAddress,
            abi: PANDORAS_KEY_ABI
        });

        let mintPending = false;
        let hasPandorasKey = user?.hasPandorasKey || false;

        if (!hasPandorasKey) {
            try {
                hasPandorasKey = await readContract({
                    contract: keyContract,
                    method: "isGateHolder",
                    params: [walletLower]
                });
            } catch (e) {
                hasPandorasKey = false;
            }
        }

        // Trigger background mint for Pandora's Key if missing
        if (!hasPandorasKey) {
            if (relayKey && relayKey !== "0x_production_private_key") {
                mintPending = true;
                // Fire-and-forget: execute mint in the background without blocking the HTTP response
                (async () => {
                    try {
                        // 🛑 DOUBLE VERIFICATION: Check on-chain immediately before minting
                        let confirmBalance = false;
                        try {
                            confirmBalance = await readContract({
                                contract: keyContract,
                                method: "isGateHolder",
                                params: [walletLower]
                            });
                        } catch(e) {}
                        
                        if (confirmBalance) {
                            console.log(`⚠️ [Handshake] Double verification skipped mint: ${walletLower} already has Pandora's Key`);
                            if (user) {
                                await db.update(users).set({ hasPandorasKey: true, updatedAt: new Date() }).where(eq(users.id, user.id));
                            }
                            return; // Stop the mint execution!
                        }

                        const adminAccount = privateKeyToAccount({ client, privateKey: relayKey as `0x${string}` });
                        const tx = prepareContractCall({ contract: keyContract, method: "adminMint", params: [walletLower] });
                        await sendTransaction({ transaction: tx, account: adminAccount });
                        console.log(`✅ [Handshake] Global Key minted for ${walletLower}`);
                        
                        // Sync Database & Trigger Marketing Events once on-chain tx is successful
                        let dbUserId = user?.id;
                        if (user) {
                            await db.update(users).set({ hasPandorasKey: true, updatedAt: new Date() }).where(eq(users.id, user.id));
                        } else {
                            dbUserId = crypto.randomUUID();
                            await db.insert(users).values({
                                id: dbUserId,
                                walletAddress: walletLower,
                                hasPandorasKey: true,
                                connectionCount: 1,
                                lastConnectionAt: new Date(),
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                acquisitionSource: "external_handshake",
                                walletVerified: true
                            }).onConflictDoNothing();
                            console.log(`🆕 [Handshake] Silent registration for ${walletLower}`);
                        }

                        // Trigger Marketing Events
                        const origin = new URL(req.url).origin;
                        const events = [{
                            event: 'IDENTITY_VERIFIED',
                            projectId: project?.id || 'pandoras',
                            walletAddress: walletLower,
                            userId: dbUserId || user?.id,
                            metadata: { source: 'external_handshake', hasPandorasKey: true }
                        }];

                        for (const ev of events) {
                            fetch(`${origin}/api/v1/marketing/events`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(ev)
                            }).catch(() => {});
                        }
                    } catch (e) {
                        console.error("[Handshake] Global Key background mint failed:", e);
                    }
                })();
            }
        }

        // ── 2. PROTOCOL ACCESS: ACCESS CARD (LICENSE) ───────────────────────────
        
        let hasProtocolAccess = false;
        let parsedW2e: any = project?.w2eConfig || {};
        if (typeof parsedW2e === 'string') { try { parsedW2e = JSON.parse(parsedW2e); } catch { parsedW2e = {}; } }
        const licenseAddress = parsedW2e?.accessCardAddress || project?.licenseContractAddress;

        if (licenseAddress && licenseAddress !== "0x0000000000000000000000000000000000000000") {
            const licenseContract = getContract({
                client,
                chain: config.chain,
                address: licenseAddress
            });

            // Check balance/ownership
            try {
                const balance = await readContract({
                    contract: licenseContract,
                    method: "function balanceOf(address) view returns (uint256)",
                    params: [walletLower]
                });
                hasProtocolAccess = Number(balance) > 0;
            } catch (e) {
                console.warn(`[Handshake] Protocol access check failed for ${licenseAddress}:`, e);
            }

            // Auto-mint protocol Access Card if missing
            if (!hasProtocolAccess) {
                    if (accessMinterKey && accessMinterKey !== "0x_production_private_key") {
                    mintPending = true;
                    // Fire-and-forget: execute mint in the background without blocking the HTTP response
                    (async () => {
                        try {
                            const adminAccount = privateKeyToAccount({ client, privateKey: accessMinterKey as `0x${string}` });
                            
                            // Try adminMint first (Standard Pass), fallback to mint (SBT)
                            let mintTx;
                            try {
                                mintTx = prepareContractCall({
                                    contract: licenseContract,
                                    method: "function adminMint(address to)",
                                    params: [walletLower]
                                });
                            } catch (e) {
                                mintTx = prepareContractCall({
                                    contract: licenseContract,
                                    method: "function mint(address to)",
                                    params: [walletLower]
                                });
                            }

                            await sendTransaction({ transaction: mintTx, account: adminAccount });
                            console.log(`✅ [Handshake] Protocol Access Card minted for ${walletLower} (Project: ${project.slug})`);

                            // Queue webhook and marketing event on success
                            try {
                                const { WebhookService } = await import('@/lib/integrations/webhook-service');
                                await WebhookService.queueEvent('system', 'lead.converted', {
                                    event: 'lead.converted',
                                    timestamp: new Date().toISOString(),
                                    data: {
                                        wallet: walletLower,
                                        project_id: project.id,
                                        project_slug: project.slug,
                                        has_pandoras_key: true,
                                        has_protocol_access: true,
                                        source: 'external_handshake',
                                    }
                                });
                            } catch (_) {}

                            const origin = new URL(req.url).origin;
                            fetch(`${origin}/api/v1/marketing/events`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    event: 'ACCESS_CARD_ACQUIRED',
                                    projectId: project?.id,
                                    walletAddress: walletLower,
                                    metadata: { source: 'external_handshake', projectSlug: project?.slug }
                                })
                            }).catch(() => {});

                        } catch (e) {
                            console.error("[Handshake] Protocol Access Card mint failed:", e);
                        }
                    })();
                }
            }
        }

        // ── 3. GLOBAL SYNC: DB & MARKETING (For existing/instant access users) ──
        
        let dbUserId = user?.id;

        if (hasPandorasKey) {
            if (user) {
                await db.update(users).set({ hasPandorasKey: true, updatedAt: new Date() }).where(eq(users.id, user.id));
            } else {
                // 🧬 Phase 90: Silent Pre-Registration
                dbUserId = crypto.randomUUID();
                try {
                    await db.insert(users).values({
                        id: dbUserId,
                        walletAddress: walletLower,
                        hasPandorasKey: true,
                        connectionCount: 1,
                        lastConnectionAt: new Date(),
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        acquisitionSource: "external_handshake",
                        walletVerified: true
                    }).onConflictDoNothing();
                    console.log(`🆕 [Handshake] Silent registration for ${walletLower}`);
                } catch (e) {
                    console.warn("[Handshake] Pre-registration skipped (likely conflict):", e);
                }
            }

            // Trigger Marketing Events (Synchronous for cached users)
            try {
                const origin = new URL(req.url).origin;
                const events = [];
                
                events.push({
                    event: 'IDENTITY_VERIFIED',
                    projectId: project?.id || 'pandoras',
                    walletAddress: walletLower,
                    userId: dbUserId,
                    metadata: { source: 'external_handshake', hasPandorasKey: true }
                });

                if (hasProtocolAccess) {
                    events.push({
                        event: 'ACCESS_CARD_ACQUIRED',
                        projectId: project?.id,
                        walletAddress: walletLower,
                        metadata: { source: 'external_handshake', projectSlug: project?.slug }
                    });
                }

                // Fire events to tracking engine
                for (const ev of events) {
                    fetch(`${origin}/api/v1/marketing/events`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(ev)
                    }).catch(() => {});
                }
            } catch (e) {
                console.warn("[Handshake] Sync failed:", e);
            }
        }

        // 🔔 Notify Bull's Lab when a user earns protocol access (lead.converted - Synchronous for cached users)
        if (hasProtocolAccess && project && !mintPending) {
            try {
                const { WebhookService } = await import('@/lib/integrations/webhook-service');
                await WebhookService.queueEvent('system', 'lead.converted', {
                    event: 'lead.converted',
                    timestamp: new Date().toISOString(),
                    data: {
                        wallet: walletLower,
                        project_id: project.id,
                        project_slug: project.slug,
                        has_pandoras_key: hasPandorasKey,
                        has_protocol_access: hasProtocolAccess,
                        source: 'external_handshake',
                    }
                });
            } catch (_) { /* Non-critical */ }
        }

        return NextResponse.json({ 
            success: true, 
            hasPandorasKey, 
            hasProtocolAccess,
            mintPending,
            wallet: walletLower 
        });

    } catch (error) {
        console.error('[Handshake] Fatal Error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
