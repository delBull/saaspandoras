import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PboxError, creditPbox } from '@/lib/pbox/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  walletAddress: z.string().trim().min(1).max(64),
  userId: z.string().trim().max(255).optional().nullable(),
  amount: z.number().int().positive().max(1_000_000),
  source: z.string().trim().min(1).max(60),
  reference: z.string().trim().max(255).optional().nullable(),
  idempotencyKey: z.string().trim().min(1).max(200),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/**
 * POST /api/v1/internal/pbox/credit
 *
 * S2S autenticado para acreditar PBOX por eventos verificados en servidor.
 * Idempotente por `idempotencyKey`; el saldo canónico vive en Core.
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get('Authorization');
  const coreKey = process.env.PANDORA_CORE_KEY;
  if (!coreKey || authHeader !== `Bearer ${coreKey}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }
  try {
    const result = await creditPbox(parsed.data);
    return NextResponse.json({ ok: true, ...result }, { status: result.applied ? 201 : 200 });
  } catch (error) {
    if (error instanceof PboxError) {
      return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
    }
    console.error('[internal/pbox/credit] error:', error);
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
