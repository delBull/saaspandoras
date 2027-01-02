import { NextResponse } from 'next/server';
import { getAuth } from '@saasfly/auth-sdk';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { PboxError, requestPboxClaim, resolveCoreUser } from '@/lib/pbox/ledger';
import { notifyPboxClaimQueued } from '@/lib/agora-notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/me/pbox/claim
 *
 * Solicita el claim PBOX del consumidor autenticado en Agora (web). Reutiliza
 * el ledger Core: valida flags/config, reserva atómicamente y encola el mint
 * en background. Nunca firma ni espera blockchain en la request.
 */
export async function POST(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) {
    return NextResponse.json(
      { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para reclamar PBOX.' },
      { status: 401 },
    );
  }
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) {
    return NextResponse.json({ ok: false, error: 'INVALID_WALLET' }, { status: 401 });
  }

  try {
    const user = await resolveCoreUser({ walletAddress: wallet });
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'USER_NOT_FOUND', message: 'Vuelve a iniciar sesión para reclamar.' },
        { status: 404 },
      );
    }

    const result = await requestPboxClaim({
      userId: String(user.id),
      walletAddress: wallet,
      source: 'agora_web',
    });

    try {
      await notifyPboxClaimQueued({
        userId: String(user.id),
        wallet,
        amount: Number(result.claim.amount),
        claimId: result.claim.id,
      });
    } catch (notifyError) {
      console.warn('[me/pbox/claim] notification failed:', notifyError);
    }

    return NextResponse.json(
      {
        ok: true,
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
        { ok: false, error: error.code, message: error.message, ...(error.details ?? {}) },
        { status: error.status },
      );
    }
    console.error('[me/pbox/claim] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
