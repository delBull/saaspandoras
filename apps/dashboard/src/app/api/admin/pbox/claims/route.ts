import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ethers } from 'ethers';
import { getNexusAuthContext } from '@saasfly/shared';
import { getAuth, isAdmin } from '@saasfly/auth-sdk';
import {
  db,
  pboxClaims,
  pboxBalances,
  outboxEvents,
  eq,
  and,
  inArray,
  sql,
} from '@saasfly/db-core';
import { normalizePboxWallet, resolvePboxConfig } from '@/lib/pbox/config';
import { recordActionEvent } from '@/lib/governance/action-ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLAIM_STATUSES = ['PENDING', 'SUBMITTING', 'CONFIRMED', 'FAILED'] as const;
type ClaimStatus = (typeof CLAIM_STATUSES)[number];

const CHAIN_META: Record<number, { name: string; explorerBaseUrl: string }> = {
  8453: { name: 'Base', explorerBaseUrl: 'https://basescan.org' },
  84532: { name: 'Base Sepolia', explorerBaseUrl: 'https://sepolia.basescan.org' },
  11155111: { name: 'Ethereum Sepolia', explorerBaseUrl: 'https://sepolia.etherscan.io' },
  137: { name: 'Polygon', explorerBaseUrl: 'https://polygonscan.com' },
};

const requeueSchema = z.object({
  action: z.literal('requeue'),
  claimId: z.string().trim().min(1).max(64),
});

async function requireAdmin(request: Request): Promise<{ actor: string; orgId: string } | null> {
  try {
    const nexus = await getNexusAuthContext(request.headers);
    const canManage =
      nexus.permissions?.['nexus.manage'] ||
      nexus.permissions?.['growth.manage'] ||
      nexus.role === 'SUPER_ADMIN' ||
      nexus.role === 'ADMIN' ||
      (nexus.role as string) === 'OWNER';
    if (nexus.isAuthenticated && canManage) {
      return {
        actor: nexus.collaboratorId
          ? `collaborator:${nexus.collaboratorId}`
          : `nexus:${nexus.wallet || nexus.email || 'admin'}`,
        orgId: String(nexus.canonicalOrgId || 'pandoras'),
      };
    }
  } catch {
    // sigue con sesión admin clásica
  }

  try {
    const { session } = await getAuth();
    if (session?.address && (await isAdmin(session.address))) {
      return { actor: `admin:${session.address.toLowerCase()}`, orgId: 'pandoras' };
    }
  } catch {
    return null;
  }
  return null;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

async function rpc<T = unknown>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => null)) as
      | { result?: T; error?: { message?: string } }
      | null;
    if (!res.ok || !body || body.error) {
      throw new Error(body?.error?.message || `RPC_HTTP_${res.status}`);
    }
    return body.result as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Lectura opcional de conciliación on-chain; nunca inventa valores si el RPC falla. */
async function readOnChain(config: ReturnType<typeof resolvePboxConfig>) {
  if (!config.configured) {
    return {
      available: false as const,
      reason: 'PBOX_NOT_CONFIGURED',
      missing: config.missing,
    };
  }
  const chain = CHAIN_META[config.chainId];
  try {
    const workerAddress = new ethers.Wallet(config.minterPrivateKey).address;
    // selector totalSupply() = 0x18160ddd
    const [supplyHex, balanceHex] = await Promise.all([
      rpc<string>(config.rpcUrl, 'eth_call', [
        { to: config.tokenAddress, data: '0x18160ddd' },
        'latest',
      ]),
      rpc<string>(config.rpcUrl, 'eth_getBalance', [workerAddress, 'latest']),
    ]);
    const totalSupplyPbox = ethers.utils.formatUnits(ethers.BigNumber.from(supplyHex), 18);
    const workerBalanceEth = ethers.utils.formatEther(ethers.BigNumber.from(balanceHex));
    return {
      available: true as const,
      chainId: config.chainId,
      chainName: chain?.name ?? `chain-${config.chainId}`,
      tokenAddress: config.tokenAddress,
      totalSupplyPbox,
      workerAddress,
      workerBalanceEth,
    };
  } catch (error) {
    return {
      available: false as const,
      reason: error instanceof Error ? error.message.slice(0, 200) : 'RPC_ERROR',
    };
  }
}

/** GET /api/admin/pbox/claims — ledger, claims y conciliación (sólo admin/nexus). */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const url = new URL(request.url);
    const statusParam = (url.searchParams.get('status') || '').toUpperCase();
    const status = (CLAIM_STATUSES as readonly string[]).includes(statusParam)
      ? (statusParam as ClaimStatus)
      : null;
    const walletParam = url.searchParams.get('wallet');
    let wallet: string | null = null;
    if (walletParam && walletParam.trim()) {
      wallet = normalizePboxWallet(walletParam);
      if (!wallet) return NextResponse.json({ error: 'INVALID_WALLET' }, { status: 400 });
    }
    const limitRaw = Number(url.searchParams.get('limit') || 50);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 200) : 50;

    const filters = [];
    if (status) filters.push(eq(pboxClaims.status, status));
    if (wallet) filters.push(eq(pboxClaims.walletAddress, wallet));
    const whereClause = filters.length === 0 ? undefined : filters.length === 1 ? filters[0] : and(...filters);

    const claimRowsQuery = db.select().from(pboxClaims);
    const claimRows = await (whereClause ? claimRowsQuery.where(whereClause) : claimRowsQuery)
      .orderBy(sql`${pboxClaims.createdAt} desc`)
      .limit(limit);

    const claimIds = claimRows.map((c) => String(c.id));
    const outboxRows =
      claimIds.length > 0
        ? await db
            .select()
            .from(outboxEvents)
            .where(
              and(
                eq(outboxEvents.aggregateType, 'pbox_claim'),
                inArray(outboxEvents.aggregateId, claimIds),
              ),
            )
            .orderBy(sql`${outboxEvents.createdAt} desc`)
        : [];
    const latestOutbox = new Map<string, (typeof outboxRows)[number]>();
    for (const ev of outboxRows) {
      if (!latestOutbox.has(ev.aggregateId)) latestOutbox.set(ev.aggregateId, ev);
    }

    const [claimSummaryRows, balanceSummaryRows, outboxSummaryRows, confirmedRows, openRows] =
      await Promise.all([
        db
          .select({
            status: pboxClaims.status,
            count: sql<string>`count(*)`,
            amount: sql<string>`coalesce(sum(${pboxClaims.amount}), 0)`,
          })
          .from(pboxClaims)
          .groupBy(pboxClaims.status),
        db
          .select({
            wallets: sql<string>`count(*)`,
            totalEarned: sql<string>`coalesce(sum(${pboxBalances.totalEarned}), 0)`,
            reserved: sql<string>`coalesce(sum(${pboxBalances.reserved}), 0)`,
            claimed: sql<string>`coalesce(sum(${pboxBalances.claimed}), 0)`,
          })
          .from(pboxBalances),
        db
          .select({
            status: outboxEvents.status,
            count: sql<string>`count(*)`,
          })
          .from(outboxEvents)
          .where(eq(outboxEvents.aggregateType, 'pbox_claim'))
          .groupBy(outboxEvents.status),
        db
          .select({ amount: sql<string>`coalesce(sum(${pboxClaims.amount}), 0)` })
          .from(pboxClaims)
          .where(eq(pboxClaims.status, 'CONFIRMED')),
        db
          .select({ amount: sql<string>`coalesce(sum(${pboxClaims.amount}), 0)` })
          .from(pboxClaims)
          .where(inArray(pboxClaims.status, ['PENDING', 'SUBMITTING'])),
      ]);

    const claimsByStatus: Record<string, { count: number; amount: number }> = {};
    for (const status of CLAIM_STATUSES) claimsByStatus[status] = { count: 0, amount: 0 };
    for (const row of claimSummaryRows) {
      claimsByStatus[String(row.status).toUpperCase()] = {
        count: Number(row.count ?? 0),
        amount: Number(row.amount ?? 0),
      };
    }
    const outboxByStatus: Record<string, number> = { pending: 0, processing: 0, processed: 0, failed: 0 };
    for (const row of outboxSummaryRows) {
      outboxByStatus[String(row.status)] = Number(row.count ?? 0);
    }

    const balances = balanceSummaryRows[0];
    const totalEarned = Number(balances?.totalEarned ?? 0);
    const reserved = Number(balances?.reserved ?? 0);
    const claimed = Number(balances?.claimed ?? 0);
    const openClaimsTotal = Number(openRows[0]?.amount ?? 0);
    const confirmedClaimsTotal = Number(confirmedRows[0]?.amount ?? 0);

    const config = resolvePboxConfig();
    const chain = config.configured ? CHAIN_META[config.chainId] : undefined;
    const onChain = await readOnChain(config);

    return NextResponse.json(
      {
        ok: true,
        config: {
          configured: config.configured,
          chainId: config.configured ? config.chainId : null,
          chainName: chain?.name ?? (config.configured ? `chain-${config.chainId}` : null),
          tokenAddress: config.configured ? config.tokenAddress : null,
          explorerBaseUrl: chain?.explorerBaseUrl ?? null,
          missing: config.configured ? [] : config.missing,
        },
        summary: {
          wallets: Number(balances?.wallets ?? 0),
          totalEarned,
          reserved,
          claimed,
          available: Math.max(0, totalEarned - reserved - claimed),
          claims: claimsByStatus,
          outbox: outboxByStatus,
          reconciliation: {
            reservedVsOpenClaimsDelta: reserved - openClaimsTotal,
            claimedVsConfirmedClaimsDelta: claimed - confirmedClaimsTotal,
            openClaimsTotal,
            confirmedClaimsTotal,
            ok:
              reserved - openClaimsTotal === 0 &&
              claimed - confirmedClaimsTotal === 0,
          },
          onChain,
        },
        claims: claimRows.map((c) => {
          const outbox = latestOutbox.get(String(c.id));
          const txHash = c.txHash ?? null;
          const payloadChainId = Number(
            (outbox?.payload as Record<string, unknown> | null | undefined)?.chainId,
          );
          const claimChain = CHAIN_META[payloadChainId] ?? chain;
          return {
            id: String(c.id),
            userId: c.userId,
            walletAddress: c.walletAddress,
            amount: Number(c.amount),
            status: String(c.status).toUpperCase(),
            txHash,
            explorerUrl: txHash && claimChain ? `${claimChain.explorerBaseUrl}/tx/${txHash}` : null,
            error: c.error ?? null,
            attempts: Number(c.attempts ?? 0),
            source: c.source ?? 'core',
            createdAt: toIso(c.createdAt),
            updatedAt: toIso(c.updatedAt),
            submittedAt: toIso(c.submittedAt),
            confirmedAt: toIso(c.confirmedAt),
            outbox: outbox
              ? {
                  id: String(outbox.id),
                  status: String(outbox.status),
                  attempts: Number(outbox.attempts ?? 0),
                  lastError: outbox.lastError ?? null,
                  processedAt: toIso(outbox.processedAt),
                  createdAt: toIso(outbox.createdAt),
                }
              : null,
          };
        }),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[admin/pbox/claims] GET:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

/** POST /api/admin/pbox/claims — reconcilia/reintenta un claim vía outbox. */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = requeueSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }
  const { claimId } = parsed.data;

  try {
    const config = resolvePboxConfig();
    if (!config.configured) {
      return NextResponse.json(
        { error: 'PBOX_NOT_CONFIGURED', missing: config.missing },
        { status: 503 },
      );
    }

    const [claim] = await db
      .select()
      .from(pboxClaims)
      .where(eq(pboxClaims.id, claimId))
      .limit(1);
    if (!claim) return NextResponse.json({ error: 'CLAIM_NOT_FOUND' }, { status: 404 });

    const status = String(claim.status).toUpperCase();
    if (status !== 'PENDING' && status !== 'SUBMITTING') {
      return NextResponse.json(
        { error: 'CLAIM_NOT_REQUEUEABLE', status },
        { status: 409 },
      );
    }

    const active = await db
      .select({ id: outboxEvents.id, status: outboxEvents.status })
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.aggregateType, 'pbox_claim'),
          eq(outboxEvents.aggregateId, claimId),
          inArray(outboxEvents.status, ['pending', 'processing']),
        ),
      )
      .limit(1);
    if (active[0]) {
      return NextResponse.json(
        { error: 'OUTBOX_ALREADY_ACTIVE', outboxEventId: String(active[0].id), status: active[0].status },
        { status: 409 },
      );
    }

    const [event] = await db
      .insert(outboxEvents)
      .values({
        organizationId: null,
        aggregateType: 'pbox_claim',
        aggregateId: claimId,
        eventType: 'pbox.mint',
        payload: {
          claimId,
          userId: claim.userId,
          walletAddress: claim.walletAddress,
          amount: Number(claim.amount),
          chainId: config.chainId,
          requeuedBy: admin.actor,
        },
        status: 'pending',
      })
      .returning({ id: outboxEvents.id });
    if (!event) {
      return NextResponse.json({ error: 'OUTBOX_ENQUEUE_FAILED' }, { status: 500 });
    }

    await recordActionEvent({
      orgId: admin.orgId,
      actionType: 'pbox.claim.requeue',
      status: 'EXECUTED',
      resourceScope: `pbox_claim:${claimId}`,
      proposedBy: admin.actor,
      proposal: { claimId, previousStatus: status, outboxEventId: String(event.id) },
      approvedBy: admin.actor,
      result: { queued: true, outboxEventId: String(event.id) },
      correlationId: `pbox-claim:${claimId}`,
    });

    return NextResponse.json({
      ok: true,
      claimId,
      outboxEventId: String(event.id),
      message: 'Claim reencolado en el outbox; el worker lo reconcilia en background.',
    });
  } catch (error) {
    console.error('[admin/pbox/claims] POST:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
