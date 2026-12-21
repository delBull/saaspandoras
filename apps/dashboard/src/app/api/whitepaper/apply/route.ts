import { NextResponse } from "next/server";

/**
 * Ruta retirada: pertenecía a la landing `/whitepaper/apply` (retirada y
 * redirigida a `/es/rwa/aplicar`).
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
