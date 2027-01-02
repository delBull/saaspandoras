import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { purchases, projects, users, daoMembers, ambassadors, ambassadorClients, ambassadorCommissions, marketingLeads, marketingLeadEvents, partnerReputationEvents } from '@saasfly/db/schema';
import { eq, and, sql } from "@saasfly/db-core";
import crypto from 'crypto';
import { getAuth } from '@saasfly/auth-sdk';
import { headers } from 'next/headers';
import { TelemetryService } from '@/lib/security/telemetry';
import { withSecurity, apiRateLimiter } from '@saasfly/shared';
import { verifySignature } from 'thirdweb/auth';
import { client } from '@saasfly/shared/thirdweb-client';
import { SovereignIpfsOrchestrator } from '@saasfly/hermes-core';
import { SovereignIpfsAlerting } from '@saasfly/hermes-core';
import { sendPurchaseEmail } from '@/lib/email/purchase-mailer';
import { getArtifactAddress, mintSnaraiArtifacts } from '@/lib/dao/snaraiArtifactMinter';
import { notifyArtifactMinted } from '@/lib/agora-notifications';

async function handler(
    req: Request,
    { params }: { params: Promise<{ projectId: string }> }
) {
    try {
        const { projectId } = await params;
        const projectIdNum = parseInt(projectId);
        const { purchaseId, action, reason, signature, message, signerAddress } = await req.json();
        const { session } = await getAuth(await headers());
        const walletAddress = session?.address;

        if (!walletAddress || !purchaseId || !action) {
            return NextResponse.json({ error: 'Missing required fields or Unauthorized' }, { status: 400 });
        }

        // 1. Verify Project Ownership
        const project = await db.query.projects.findFirst({
            where: eq(projects.id, projectIdNum)
        });

        if (!project || project.applicantWalletAddress?.toLowerCase() !== walletAddress.toLowerCase()) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        // 1.5 HIGH-SECURITY STEP: Re-verify identity via wallet signature
        // Approving/Rejecting a purchase affects real money transfers. Require a
        // fresh signature of the exact operation from the project owner's wallet.
        if (!signature || !message || !signerAddress) {
            return NextResponse.json({ error: 'Signature required for this action' }, { status: 400 });
        }

        const expectedMessage = `Pandoras Admin Action\nProject: ${projectIdNum}\nPurchase: ${purchaseId}\nAction: ${String(action).toUpperCase()}`;
        if (message !== expectedMessage) {
            return NextResponse.json({ error: 'Invalid action message' }, { status: 400 });
        }

        const signerIsOwner = signerAddress.toLowerCase() === project.applicantWalletAddress?.toLowerCase();
        if (!signerIsOwner) {
            return NextResponse.json({ error: 'Forbidden: Signature must come from the project owner wallet' }, { status: 403 });
        }

        const signatureValid = await verifySignature({
            client,
            message,
            signature,
            address: signerAddress,
        });

        if (!signatureValid) {
            console.error(`❌ [APPROVE] Signature verification FAILED for purchase ${purchaseId}`);
            return NextResponse.json({ error: 'Invalid signature. Refresca e inténtalo de nuevo.' }, { status: 401 });
        }
        console.log(`✅ [APPROVE] Signature verified for ${signerAddress} (action=${action})`);

        // 2. Fetch Purchase and verify it belongs to this project
        const purchase = await db.query.purchases.findFirst({
            where: and(
                eq(purchases.id, purchaseId),
                eq(purchases.projectId, projectIdNum)
            )
        });

        if (!purchase) {
            return NextResponse.json({ error: 'Purchase not found in this project' }, { status: 404 });
        }

        const purchaseMeta = (purchase.metadata && typeof purchase.metadata === 'object' ? purchase.metadata : {}) as any;

        // 3. Resolve Target Wallet for Blockchain Issuance
        let targetWallet = purchase.userId.startsWith('0x') ? purchase.userId : null;
        if (!targetWallet && typeof purchaseMeta?.wallet_address === 'string' && /^0x[a-fA-F0-9]{40}$/.test(purchaseMeta.wallet_address)) {
            targetWallet = purchaseMeta.wallet_address;
        }
        
        if (!targetWallet) {
            // Find email of the shadow user
            const shadowUser = await db.query.users.findFirst({
                where: eq(users.id, purchase.userId)
            });
            
            if (shadowUser?.email) {
                // Find if a real wallet user exists with this email
                const realUser = await db.query.users.findFirst({
                    where: and(
                        eq(users.email, shadowUser.email),
                        sql`${users.id} LIKE '0x%'`
                    )
                });
                if (realUser) targetWallet = realUser.id;
            }
        }

        // 4. Calculate Units (preferir quantity explícita de la orden/fase)
        const tokenPrice = Number(project.tokenPriceUsd || 50);
        const metaQuantity = Number(purchaseMeta?.quantity);
        const units = Number.isFinite(metaQuantity) && metaQuantity > 0
            ? Math.floor(metaQuantity)
            : Math.floor(Number(purchase.amount) / (tokenPrice > 0 ? tokenPrice : 50));

        // Fix #9: Validate units against max possible (prevent overflow/abuse)
        // Default max: 1M tokens (1,000,000) - reasonable limit for most DAOs
        const maxUnits = 1000000;
        if (units > maxUnits) {
            return NextResponse.json({ 
                error: `Units exceed maximum allowed (${maxUnits}). Contact support.` 
            }, { status: 400 });
        }

        let artifactMint: any = null;
        if (action === 'approve') {
            // Generate integrity proof (Agreement Hash)
            const agreementContent = `Investor Participation & Digital Certificate Agreement v2.0 - Project: ${project.title} - Purchase: ${purchaseId} - User: ${purchase.userId} - Units: ${purchase.amount}`;
            const agreementHash = crypto.createHash('sha256').update(agreementContent).digest('hex');

            // 🔐 Sovereign IPFS Legal Agreement Anchoring (Level 3 - Synchronous Dual-Pin)
            let ipfsMetadata: Record<string, any> = {};
            try {
                const orchestrator = new SovereignIpfsOrchestrator();
                const pinResult = await orchestrator.pinJson({
                    title: `Digital Participation Agreement — ${project.title}`,
                    projectSlug: project.slug,
                    purchaseId,
                    targetWallet: targetWallet || null,
                    units,
                    agreementContent,
                    agreementHash,
                    certifiedAt: new Date().toISOString(),
                }, {
                    name: `legal_agreement_${project.slug}_${purchaseId}.json`,
                    category: 'LEGAL_AGREEMENT',
                });

                ipfsMetadata = {
                    legalEvidenceStatus: pinResult.replicationStatus === 'DURABLE' ? 'DURABLE' : 'ANCHORED',
                    ipfsCid: pinResult.cid,
                    backupIpfsCid: pinResult.backupCid,
                    ipfsUri: `ipfs://${pinResult.cid}`,
                    durabilityProof: pinResult.durabilityProof,
                    replicationStatus: pinResult.replicationStatus,
                };
            } catch (err: any) {
                console.warn('[PurchasesApprove] IPFS legal anchor warning (fail-safe fallback):', err?.message);
                ipfsMetadata = {
                    legalEvidenceStatus: 'PENDING',
                    replicationStatus: 'DEGRADED',
                    ipfsError: err?.message || 'Failed to anchor legal agreement to IPFS',
                };
                SovereignIpfsAlerting.notifyL3DurabilityDegraded({
                    category: 'LEGAL_AGREEMENT',
                    name: `legal_agreement_${project.slug}_${purchaseId}.json`,
                    primaryCid: 'UNPINNED',
                    reason: err?.message || 'IPFS pinning failed during purchase approval',
                }).catch(() => {});
            }

            // Ambassador Logic
            let ambassador = null;
            const meta = purchase.metadata as any;
            const referralCode = meta?.referralCode || meta?.ref;
            if (referralCode) {
                ambassador = await db.query.ambassadors.findFirst({
                    where: eq(ambassadors.referralCode, String(referralCode))
                });
            }

            // 🔒 FIX #1: WRAP BOTH UPDATES IN A SINGLE TRANSACTION to prevent race conditions
            // This ensures either BOTH the purchase update AND daoMembers sync succeed,
            // or NEITHER does - atomic operation.
            await db.transaction(async (tx) => {
                // Step 1: Update purchase status
                await tx.update(purchases)
                    .set({
                        status: 'completed' as any,
                        agreementHash: agreementHash,
                        metadata: {
                            ...(typeof purchase.metadata === 'object' && purchase.metadata !== null ? (purchase.metadata as any) : {}),
                            ...ipfsMetadata,
                        },
                        updatedAt: new Date()
                    })
                    .where(eq(purchases.id, purchaseId));

                // Step 2: Register/Update member in DAO Statistics (isolated in transaction)
                if (targetWallet) {
                    await tx.insert(daoMembers).values({
                        projectId: projectIdNum,
                        wallet: targetWallet.toLowerCase(),
                        artifactsCount: units,
                        votingPower: String(units),
                        joinedAt: new Date()
                    }).onConflictDoUpdate({
                        target: [daoMembers.projectId, daoMembers.wallet],
                        set: { 
                            artifactsCount: sql`${daoMembers.artifactsCount} + ${units}`,
                            votingPower: sql`CAST(${daoMembers.votingPower} + CAST(${units} AS DECIMAL) AS VARCHAR)`,
                            lastActiveAt: new Date()
                        }
                    });

                    // Step 3: Compute commissions and subscriptions
                    const meta = purchase.metadata as any;

                    if (meta?.tier === 'Hermes Growth Monthly' || meta?.tier === 'Hermes Growth Annual') {
                        const isAnnual = meta?.tier === 'Hermes Growth Annual';
                        const grantDays = isAnnual ? 365 : 30;
                        const refRewardDays = isAnnual ? 30 : 14;
                        const refRewardPoints = isAnnual ? 30 : 14;

                        // Hermes Subscription Logic
                        // 1. Grant Days to the Buyer's project
                        const { SubscriptionEngine } = await import('@/lib/platform/subscription-engine');
                        await SubscriptionEngine.grantFreeDays(projectIdNum, grantDays);
                        console.log(`✅ Project ${projectIdNum}: +${grantDays} Days granted to buyer (${meta.tier})`);

                        // 2. Hermes Referral Logic
                        if (ambassador && ambassador.projectId) {
                            const { sendReferralPaid } = await import('@/lib/email/hermes-mailer');
                            const { HermesOperationalAlerts } = await import('@saasfly/hermes-core');
                            
                            await SubscriptionEngine.grantFreeDays(ambassador.projectId, refRewardDays);
                            
                            // Insert Reputation Event
                            await tx.insert(partnerReputationEvents).values({
                                ambassadorId: ambassador.id,
                                event: `HERMES_REFERRAL_${projectIdNum}`,
                                points: refRewardPoints
                            });

                            const user = await db.query.users.findFirst({ where: eq(users.email, ambassador.email) });
                            const ambProject = await db.query.projects.findFirst({ where: eq(projects.id, ambassador.projectId) });
                            
                            if (user && ambProject) {
                                // Notifications (Omnichannel)
                                await sendReferralPaid(user.email || ambassador.email, user.name || 'Gestor', refRewardDays, refRewardPoints);
                                await HermesOperationalAlerts.sendAlert(
                                    ambProject.slug,
                                    `🏆 *Hermes Growth*\n\n¡Felicidades! Un invitado tuyo ha adquirido el plan operativo ${isAnnual ? 'Anual' : 'Mensual'}. Has sido recompensado con +${refRewardDays} Días Gratis y +${refRewardPoints} Reputation Points.`
                                );
                                console.log(`✅ Project ${projectIdNum}: +${refRewardDays} Days and +${refRewardPoints} RP granted to Hermes Ambassador ${ambassador.referralCode}`);
                            }
                        }
                    } else if (ambassador) {
                        // Standard DAO/Commission Logic (S'Narai)
                        const tokenPriceUsd = project.tokenPriceUsd ? parseFloat(project.tokenPriceUsd as string) : 50;
                        const totalAmountUsdc = units * tokenPriceUsd;
                        
                        const ambassadorRate = project.ambassadorCommissionRate ? parseFloat(project.ambassadorCommissionRate as string) : 4;
                        const commissionAmount = totalAmountUsdc * (ambassadorRate / 100);

                        // Link client to ambassador
                        await tx.insert(ambassadorClients).values({
                            ambassadorId: ambassador.id,
                            clientWallet: targetWallet.toLowerCase()
                        }).onConflictDoNothing({ target: ambassadorClients.clientWallet });

                        // Log commission
                        await tx.insert(ambassadorCommissions).values({
                            ambassadorId: ambassador.id,
                            clientWallet: targetWallet.toLowerCase(),
                            amountUsdc: commissionAmount.toString(),
                            type: 'DIRECT_SALE',
                            status: 'pending',
                            sourceTxHash: purchaseId, // using purchaseId since no txHash for fiat approval
                            sourceReference: `fiat_purchase_${projectIdNum}_${units}`
                        }).onConflictDoNothing({ target: ambassadorCommissions.sourceTxHash });

                        console.log(`✅ Project ${projectId}: Commission $${commissionAmount} logged for ${ambassador.referralCode}`);

                        // Manager Override (PSM)
                        if (ambassador.managerId) {
                            const managerRate = project.managerCommissionRate ? parseFloat(project.managerCommissionRate as string) : 3;
                            const managerCommissionAmount = totalAmountUsdc * (managerRate / 100);

                            await tx.insert(ambassadorCommissions).values({
                                ambassadorId: ambassador.managerId,
                                clientWallet: targetWallet.toLowerCase(),
                                amountUsdc: managerCommissionAmount.toString(),
                                type: 'MANAGER_OVERRIDE',
                                status: 'pending',
                                sourceTxHash: `${purchaseId}_psm`, // Append suffix to make it unique
                                sourceReference: `fiat_purchase_${projectIdNum}_${units}_psm`
                            }).onConflictDoNothing({ target: ambassadorCommissions.sourceTxHash });

                            console.log(`✅ Project ${projectId}: Manager Override $${managerCommissionAmount} logged for Manager ID ${ambassador.managerId}`);
                        }

                        // Log Reputation Event
                        await tx.insert(partnerReputationEvents).values({
                            ambassadorId: ambassador.id,
                            event: `INVESTMENT_CLOSED_${projectIdNum}`,
                            points: 50
                        });
                        console.log(`🏆 Project ${projectId}: 50 Reputation Points granted to ${ambassador.referralCode}`);
                    }
                }
            });

            console.log(`✅ Project ${projectId}: Purchase ${purchaseId} approved and synced to DAO (transactional).`);

            // Emitir artefactos on-chain (1 artefacto = 1 voto) tras pago confirmado.
            // Idempotente por metadata.artifactMintTx.
            if (targetWallet && getArtifactAddress(project)) {
                if (purchaseMeta?.artifactMintTx) {
                    artifactMint = { status: 'minted', txHash: purchaseMeta.artifactMintTx, alreadyMinted: true };
                } else {
                    artifactMint = await mintSnaraiArtifacts({
                        project,
                        wallet: targetWallet,
                        quantity: units,
                        tier: purchaseMeta?.tier,
                        chainId: Number(project.chainId || 8453),
                    });
                    try {
                        await db.update(purchases).set({
                            metadata: {
                                ...(purchaseMeta || {}),
                                artifactMintStatus: artifactMint.status,
                                artifactMintTx: artifactMint.txHash || null,
                                artifactPhaseId: artifactMint.phaseId || null,
                                artifactQuantity: artifactMint.quantity || units,
                                artifactMintError: artifactMint.error || null,
                                artifactMintedAt: artifactMint.status === 'minted' ? new Date().toISOString() : null,
                            },
                            updatedAt: new Date(),
                        }).where(eq(purchases.id, purchaseId));
                    } catch (metaErr) {
                        console.warn('[PurchasesApprove] No se pudo guardar metadata de mint:', metaErr);
                    }
                    if (artifactMint.status !== 'minted') {
                        console.warn('[PurchasesApprove] Artifact mint warning:', artifactMint);
                    }
                }
                if (artifactMint?.status === 'minted' && targetWallet) {
                    try {
                        await notifyArtifactMinted({
                            wallet: targetWallet,
                            projectTitle: project.title || 'Agora',
                            tenantSlug: project.slug || '',
                            quantity: artifactMint.quantity || units,
                            txHash: artifactMint.txHash,
                            tier: purchaseMeta?.tier || null,
                            projectId: projectIdNum,
                        });
                    } catch (notifyErr) {
                        console.warn('[PurchasesApprove] notification failed:', notifyErr);
                    }
                }
            }

            TelemetryService.sendAlert(
              '💰 Purchase Approved',
              `El creador del proyecto ha aprobado una compra manualmente y se han sincronizado los tokens al DAO.`,
              'INFO',
              { 
                project: project.title,
                purchaseId,
                units,
                targetWallet
              }
            );
            
            // P0-4: Auto-certify purchase and emit purchase.completed event to outbox
            try {
                const { LegalEngine } = await import('@/lib/legal/engine');
                const pseudoTokenId = purchase.tokenId || String(purchase.id || Date.now()).slice(-6);
                await LegalEngine.certifyPurchase(purchase.purchaseId || String(purchase.id), pseudoTokenId);

                const { outboxEvents } = await import('@saasfly/db-core');
                await db.insert(outboxEvents).values({
                    aggregateType: 'purchase',
                    aggregateId: purchase.purchaseId || String(purchase.id),
                    eventType: 'purchase.completed',
                    organizationId: `org_${project.organizationId || project.slug}`,
                    payload: {
                        purchaseId: purchase.purchaseId || String(purchase.id),
                        projectId: projectIdNum,
                        buyerWallet: targetWallet || purchase.userId,
                        recipientWallet: targetWallet || purchase.userId,
                        amount: purchase.amount,
                        currency: purchase.currency || 'USD',
                    },
                    status: 'pending',
                });
            } catch (certifyErr) {
                console.warn('[PurchasesApprove] LegalEngine certification / outbox event non-blocking warning:', certifyErr);
            }

            // Try generating a marketing event if there's a lead attached to this user
            if (targetWallet || purchase.userId) {
                const shadowUser = await db.query.users.findFirst({
                    where: eq(users.id, targetWallet || purchase.userId)
                });

                if (shadowUser?.email) {
                    // Send purchase email
                    await sendPurchaseEmail(shadowUser.email, {
                        projectName: project.title,
                        projectSlug: project.slug,
                        amount: units,
                        isReturning: false,
                        legalConfig: project.legalConfig,
                        portalUrl: `https://${project.slug}.pandoras.finance/portal`, // Adjust if using custom domain
                    }).catch(e => console.error(`[PurchasesApprove] Error sending purchase email:`, e));
                }
                
                if (shadowUser?.email) {
                    const lead = await db.query.marketingLeads.findFirst({
                        where: and(eq(marketingLeads.projectId, projectIdNum), eq(marketingLeads.email, shadowUser.email))
                    });
                    
                    if (lead) {
                        try {
                            await db.insert(marketingLeadEvents).values({
                                leadId: lead.id,
                                type: 'PURCHASE_APPROVED',
                                semanticHash: `purchase_approved_${purchase.id}`,
                                payload: { purchaseId: purchase.id, units, amount: purchase.amount }
                            }).onConflictDoNothing();
                            console.log(`✅ Event PURCHASE_APPROVED logged for lead ${lead.id}`);
                        } catch (e) {
                            console.warn('Failed to log PURCHASE_APPROVED event:', e);
                        }
                    }
                }
            }

        } else if (action === 'reject') {
            await db.update(purchases)
                .set({
                    status: 'rejected' as any,
                    metadata: {
                        ...(purchase.metadata as any),
                        rejectionReason: reason || 'Transferencia no encontrada o datos incorrectos.'
                    },
                    updatedAt: new Date()
                })
                .where(eq(purchases.id, purchaseId));

            console.log(`❌ Project ${projectId}: Purchase ${purchaseId} rejected by owner. Reason: ${reason}`);
        }

        return NextResponse.json({ 
            success: true,
            targetWallet,
            units: units || 1,
            agreementHash: action === 'approve' ? (purchase.agreementHash || null) : null,
            ...(typeof artifactMint !== 'undefined' && artifactMint ? { artifactMint } : {})
        });
    } catch (error) {
        console.error('Error in project purchase approval:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export const POST = withSecurity(handler as any, { rateLimit: apiRateLimiter });
