import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/pbox/claim-request — DEPRECADO (410 Gone).
 *
 * Firmaba intents HMAC para que el cliente ejecutara el claim on-chain y
 * reservaba saldo sin claim/worker conciliable. El flujo vigente es:
 *   POST /api/v1/internal/pbox/claim (reserva atómica + outbox)
 * con mint background en Core y confirmación por receipt on-chain.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: 'ENDPOINT_DEPRECATED',
      message: 'Flujo de claim firmado reemplazado por el claim canónico con worker background.',
      replacement: '/api/v1/internal/pbox/claim',
    },
    { status: 410 },
  );
}
