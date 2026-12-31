import { NextResponse } from 'next/server';
import { PboxError, getPboxStatus } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/internal/pbox/status?walletAddress=...&userId=...&telegramUserId=...
 * Estado canónico PBOX (saldo + claims recientes) para Edge/TMA/Agora.
 */
export async function GET(req: Request) {
  const authHeader = req.headers.get('Authorization');
  const coreKey = process.env.PANDORA_CORE_KEY;
  if (!coreKey || authHeader !== `Bearer ${coreKey}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const walletAddress = url.searchParams.get('walletAddress');
  const userId = url.searchParams.get('userId');
  const telegramUserId = url.searchParams.get('telegramUserId');
  if (!walletAddress && !userId && !telegramUserId) {
    return NextResponse.json({ error: 'MISSING_IDENTITY' }, { status: 400 });
  }
  try {
    const status = await getPboxStatus({ walletAddress, userId, telegramUserId });
    return NextResponse.json({ ok: true, ...status }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof PboxError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
    }
    console.error('[internal/pbox/status] error:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
