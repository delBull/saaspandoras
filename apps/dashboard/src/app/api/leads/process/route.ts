import { NextResponse } from "next/server";

/**
 * Ruta retirada: era el backend del formulario de aplicación de las landings
 * antiguas (`/apply`, `/protocol/apply`, `/whitepaper/apply`). Ya no crea
 * proyectos, no envía emails y no inicia flujos de WhatsApp.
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
