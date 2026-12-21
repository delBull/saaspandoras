import { NextResponse } from "next/server";

/**
 * Ruta retirada: sembraba las campañas de las landings antiguas
 * (`/founders`, `/utility-protocol`, `/start`, `/apply`), hoy retiradas.
 * No se vuelven a habilitar secuencias con ese copy.
 */
export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      error: "RETIRED",
      message: "Las campañas de las landings antiguas fueron retiradas.",
    },
    { status: 410 },
  );
}
