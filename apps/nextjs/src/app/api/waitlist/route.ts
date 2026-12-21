import { NextResponse } from "next/server";

/**
 * Ruta retirada: pertenecía a la landing antigua `/v2/waitlist` (retirada y
 * redirigida a `/v3`). El camino vigente de captación es `/es/redes` y
 * `/es/redes/invertir`.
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
