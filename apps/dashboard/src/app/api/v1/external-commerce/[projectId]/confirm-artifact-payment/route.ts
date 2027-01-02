import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { purchases, projects, daoMembers } from '@saasfly/db/schema';
import { eq, and, sql } from '@saasfly/db-core';
import { client as twClient } from '@saasfly/shared/thirdweb-client';
import { eth_getTransactionReceipt, getRpcClient } from 'thirdweb/rpc';
import { chainWithOwnRpc } from '@/lib/web3/rpc-chains';
import {
  getArtifactAddress,
  mintSnaraiArtifacts,
  resolveArtifactPriceUsd,
} from '@/lib/dao/snaraiArtifactMinter';
import { notifyArtifactMinted } from '@/lib/agora-notifications';

const USDC_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

function parseW2e(project: any): any {
  const raw = project?.w2eConfig ?? project?.w2e_config ?? {};
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  return raw || {};
}

/**
 * POST /api/v1/external-commerce/[projectId]/confirm-artifact-payment
 * Verifica un pago USDC on-chain (Base) a la tesorería y emite los artefactos
 * S'Narai vía minter autorizado. Idempotente por txHash (purchases.id).
 */
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  try {
    const { projectId: rawProjectId } = await params;
    const projectIdNum = Number(rawProjectId);
    if (!Number.isInteger(projectIdNum) || projectIdNum <= 0) {
      return NextResponse.json({ error: 'Invalid projectId' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const wallet = String(body?.wallet || '').toLowerCase();
    const txHash = String(body?.txHash || '');
    const quantity = Math.max(1, Math.floor(Number(body?.quantity) || 0));
    const tier = body?.tier ? String(body.tier) : undefined;

    if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
      return NextResponse.json({ error: 'Invalid wallet' }, { status: 400 });
    }
    if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      return NextResponse.json({ error: 'Invalid txHash' }, { status: 400 });
    }

    const project = await db.query.projects.findFirst({ where: eq(projects.id, projectIdNum) });
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

    const artifactAddress = getArtifactAddress(project);
    if (!artifactAddress) {
      return NextResponse.json({ error: 'Artifact contract not configured' }, { status: 400 });
    }
    const chainId = Number(project.chainId || 0);
    if (chainId !== 8453) {
      return NextResponse.json({ error: 'Only Base USDC checkout supported' }, { status: 400 });
    }
    const treasury = String(project.treasuryAddress || (project as any).treasury_address || '');
    if (!/^0x[a-fA-F0-9]{40}$/.test(treasury)) {
      return NextResponse.json({ error: 'Treasury not configured' }, { status: 400 });
    }

    const priceUsd = resolveArtifactPriceUsd(project, tier);
    if (!priceUsd || priceUsd <= 0) {
      return NextResponse.json({ error: 'Phase price not configured' }, { status: 400 });
    }
    const expectedUsdc = BigInt(quantity) * BigInt(Math.round(priceUsd * 1e6));

    // Verificar pago on-chain: Transfer USDC wallet -> treasury por >= esperado
    const chain = chainWithOwnRpc(8453);
    const provider = getRpcClient({ client: twClient, chain });
    let receipt: any;
    try {
      receipt = await eth_getTransactionReceipt(provider, { hash: txHash as `0x${string}` });
    } catch {
      return NextResponse.json({ error: 'Payment transaction not found on-chain' }, { status: 502 });
    }
    if (!receipt || receipt.status !== 'success') {
      return NextResponse.json({ error: 'Payment transaction failed or not confirmed' }, { status: 402 });
    }

    const logs = Array.isArray(receipt.logs) ? receipt.logs : [];
    let paid = BigInt(0);
    for (const log of logs) {
      if (!log || String(log.address || '').toLowerCase() !== USDC_BASE.toLowerCase()) continue;
      const topics = Array.isArray(log.topics) ? log.topics : [];
      if (topics.length < 3 || String(topics[0]).toLowerCase() !== TRANSFER_TOPIC) continue;
      const from = `0x${String(topics[1]).slice(-40)}`.toLowerCase();
      const to = `0x${String(topics[2]).slice(-40)}`.toLowerCase();
      if (from !== wallet || to !== treasury.toLowerCase()) continue;
      paid += BigInt(log.data && log.data !== '0x' ? log.data : '0x0');
    }
    if (paid < expectedUsdc) {
      return NextResponse.json({ error: 'Insufficient USDC payment to treasury' }, { status: 402 });
    }

    // Idempotencia por txHash
    const existing = await db.query.purchases.findFirst({ where: eq(purchases.id, txHash) });
    if (existing && (existing.metadata as any)?.artifactMintTx) {
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        artifactMint: { status: 'minted', txHash: (existing.metadata as any).artifactMintTx },
      });
    }

    if (!existing) {
      const meta = {
        wallet,
        quantity,
        tier: tier || null,
        priceUsd,
        paidUsdc: Number(paid) / 1e6,
        txHash,
        source: 'checkout_crypto',
        recordedAt: new Date().toISOString(),
      };
      await db.transaction(async (tx) => {
        await tx.insert(purchases).values({
          id: txHash,
          userId: wallet,
          projectId: projectIdNum,
          amount: String(quantity),
          currency: 'USDC',
          paymentMethod: 'crypto',
          status: 'completed',
          purchaseId: txHash,
          idempotencyKey: txHash,
          thirdwebSessionId: txHash,
          metadata: meta,
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        }).onConflictDoNothing();

        await tx.insert(daoMembers).values({
          projectId: projectIdNum,
          wallet,
          artifactsCount: quantity,
          votingPower: String(quantity),
          joinedAt: new Date(),
          lastActiveAt: new Date(),
        }).onConflictDoUpdate({
          target: [daoMembers.projectId, daoMembers.wallet],
          set: {
            artifactsCount: sql`${daoMembers.artifactsCount} + ${quantity}`,
            votingPower: sql`CAST(${daoMembers.votingPower} + CAST(${quantity} AS DECIMAL) AS VARCHAR)`,
            lastActiveAt: new Date(),
          },
        });
      });
    }

    const artifactMint = await mintSnaraiArtifacts({
      project,
      wallet,
      quantity,
      tier,
      chainId,
    });

    try {
      await db.update(purchases).set({
        metadata: {
          ...((existing?.metadata as any) || { wallet, quantity, tier, txHash }),
          artifactMintStatus: artifactMint.status,
          artifactMintTx: artifactMint.txHash || null,
          artifactPhaseId: artifactMint.phaseId || null,
          artifactQuantity: artifactMint.quantity || quantity,
          artifactMintError: artifactMint.error || null,
          artifactMintedAt: artifactMint.status === 'minted' ? new Date().toISOString() : null,
        },
        updatedAt: new Date(),
      }).where(eq(purchases.id, txHash));
    } catch (metaErr) {
      console.warn('[confirm-artifact-payment] metadata update failed:', metaErr);
    }

    if (artifactMint.status === 'minted') {
      try {
        await notifyArtifactMinted({
          wallet,
          projectTitle: project.title || 'Agora',
          tenantSlug: project.slug || '',
          quantity: artifactMint.quantity || quantity,
          txHash: artifactMint.txHash,
          tier: tier || null,
          projectId: projectIdNum,
        });
      } catch (notifyErr) {
        console.warn('[confirm-artifact-payment] notification failed:', notifyErr);
      }
    }

    return NextResponse.json({ success: true, artifactMint, paidUsdc: Number(paid) / 1e6 });
  } catch (error: any) {
    console.error('[confirm-artifact-payment] error:', error);
    return NextResponse.json({ error: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
