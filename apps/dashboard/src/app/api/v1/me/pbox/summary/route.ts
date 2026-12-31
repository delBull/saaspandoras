import { NextResponse } from 'next/server';
import { getAuth } from '@saasfly/auth-sdk';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { getPboxStatus, resolveCoreUser } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me/pbox/summary
 *
 * Saldo PBOX + claims recientes del consumidor autenticado en Agora.
 * La autoridad sale únicamente de la sesión verificada (JWT cookie), nunca de
 * una wallet enviada por el cliente.
 */
export async function GET(request: Request) {
  const auth = await getAuth(request.headers);
  if (!auth.isVerified || !auth.session?.address) {
    return NextResponse.json(
      { ok: false, error: 'UNAUTHORIZED', message: 'Inicia sesión para ver tu PBOX.' },
      { status: 401 },
    );
  }
  const wallet = normalizePboxWallet(auth.session.address);
  if (!wallet) {
    return NextResponse.json({ ok: false, error: 'INVALID_WALLET' }, { status: 401 });
  }

  try {
    const user = await resolveCoreUser({ walletAddress: wallet });
    const status = await getPboxStatus({ walletAddress: wallet, includeClaims: true });
    return NextResponse.json(
      {
        ok: true,
        walletAddress: wallet,
        userId: user?.id ?? null,
        configured: status.configured,
        balance: status.balance,
        claims: status.claims,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[me/pbox/summary] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
