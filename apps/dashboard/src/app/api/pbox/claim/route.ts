import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/pbox/claim — DEPRECADO (410 Gone).
 *
 * El claim PBOX se movió al ledger canónico de Core con worker background:
 *   POST /api/v1/internal/pbox/claim  (S2S desde Edge/Agora)
 * y el mint on-chain corre en el outbox (`pbox_claim::pbox.mint`).
 * Se elimina el path viejo de minteo síncrono/mock y el segundo ledger
 * (gamification_profiles.claimed_points) para evitar doble gasto.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: 'ENDPOINT_DEPRECATED',
      message: 'Usa el flujo de claims PBOX de Agora/Core (ledger canónico + worker background).',
      replacement: '/api/v1/internal/pbox/claim',
    },
    { status: 410 },
  );
}
