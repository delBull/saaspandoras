import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { db, users, pboxBalances, eq } from '@saasfly/db-core';
import {
  PboxError,
  requestPboxClaim,
  resolveCoreUser,
} from '@/lib/pbox/ledger';
import { normalizePboxWallet } from '@/lib/pbox/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/internal/pbox/claim
 *
 * S2S (Pandora Edge / Agora) para solicitar un claim PBOX. Valida flags y
 * configuración, reserva el saldo en Core (fuente única del ledger) y encola el
 * mint on-chain en el outbox. Responde 202 sin esperar blockchain.
 */
const bodySchema = z.object({
  userId: z.string().trim().min(1).max(255).optional(),
  telegramUserId: z.string().trim().min(1).max(255).optional(),
  walletAddress: z.string().trim().min(1).max(64).optional(),
  source: z.string().trim().max(40).optional(),
});

export async function POST(req: Request) {
  const authHeader = req.headers.get('Authorization');
  const coreKey = process.env.PANDORA_CORE_KEY;
  if (!coreKey || authHeader !== `Bearer ${coreKey}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', message: 'Body inválido' }, { status: 400 });
  }

  try {
    const { userId, telegramUserId, walletAddress, source } = parsed.data;
    if (!userId && !telegramUserId && !walletAddress) {
      return NextResponse.json({ error: 'MISSING_IDENTITY' }, { status: 400 });
    }

    let user = await resolveCoreUser({ userId, telegramUserId, walletAddress });
    const walletFromBody = normalizePboxWallet(walletAddress ?? null);

    // Native/TMA-first: un usuario que sólo existe en Edge (con wallet válida y
    // saldo PBOX en el ledger Core) se aprovisiona como usuario canónico por
    // wallet. La unicidad de `users.walletAddress` evita duplicados.
    if (!user && walletFromBody) {
      const balanceRows = await db
        .select({ totalEarned: pboxBalances.totalEarned })
        .from(pboxBalances)
        .where(eq(pboxBalances.walletAddress, walletFromBody))
        .limit(1);
      if (balanceRows[0] && Number(balanceRows[0].totalEarned) > 0) {
        await db
          .insert(users)
          .values({
            id: `pbox-${crypto.randomUUID()}`,
            walletAddress: walletFromBody,
            status: 'ACTIVE',
            acquisitionSource: 'pbox_claim_autoprovision',
          })
          .onConflictDoNothing({ target: users.walletAddress });
        user = await resolveCoreUser({ walletAddress: walletFromBody });
      }
    }

    if (!user) {
      return NextResponse.json({ error: 'USER_NOT_FOUND', message: 'Usuario no encontrado en Core' }, { status: 404 });
    }

    const wallet = normalizePboxWallet(walletAddress ?? user.walletAddress ?? null);
    if (!wallet) {
      return NextResponse.json(
        { error: 'WALLET_REQUIRED', message: 'Se requiere wallet vinculada para reclamar PBOX' },
        { status: 400 },
      );
    }

    const result = await requestPboxClaim({
      userId: String(user.id),
      walletAddress: wallet,
      source: source || 'core_internal',
    });

    return NextResponse.json(
      {
        success: true,
        claimId: result.claim.id,
        amount: result.claim.amount,
        status: result.claim.status,
        queued: true,
        claim: result.claim,
        balance: result.balance,
        message: 'Reclamo en cola; el mint on-chain se procesa en background.',
      },
      { status: 202 },
    );
  } catch (error) {
    if (error instanceof PboxError) {
      return NextResponse.json(
        { error: error.code, message: error.message, ...(error.details ?? {}) },
        { status: error.status },
      );
    }
    console.error('[internal/pbox/claim] error:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
