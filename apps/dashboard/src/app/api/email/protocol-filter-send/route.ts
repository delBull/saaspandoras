import { NextResponse } from "next/server";

/**
 * Ruta retirada: pertenecía a la landing `/utility-protocol` (retirada y
 * redirigida a `/es/rwa`). Ya no dispara secuencias de email ni toca leads.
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
