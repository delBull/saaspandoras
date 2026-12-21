import { NextResponse } from "next/server";

/**
 * Ruta retirada: recibía aplicaciones de las landings antiguas (`/apply`,
 * `/protocol/apply`). Ya no crea proyectos ni leads.
 * Camino vigente: https://pandoras.finance/es/redes
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "RETIRED",
      message: "Esta ruta fue retirada. Usa https://pandoras.finance/es/redes",
    },
    { status: 410 },
  );
}
