import { buildNdaPdf } from "@/lib/nexus/nda-pdf";
import { ONE_PAGER, onePagerMarkdown } from "@/lib/nexus/pandoras-one-pager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `GET /api/public/pitch/pandoras/pdf` — one-pager en PDF.
 *
 * Se compone con el mismo motor que los documentos de la sala: carta, márgenes
 * de 2 cm, paginación propia. No usa `window.print()` porque el resultado
 * depende del navegador (papel, escala, zoom) y salía recortado.
 *
 * El texto vive en `pandoras-one-pager.ts`, igual que la versión web: si cambia
 * una cifra, cambian las dos.
 */
export async function GET() {
  try {
    const bytes = await buildNdaPdf({
      title: "Pandora's — Ronda de inversión",
      subtitle: `${ONE_PAGER.kicker} · ${ONE_PAGER.cutoff}`,
      version: "1.0",
      dealId: "PDR-PANDORAS-CAPITAL",
      counterparty: "Inversionista",
      brand: "PANDORA'S",
      fullText: onePagerMarkdown(),
    });

    const filename = "Pandoras-Resumen-Ronda-2026-11.pdf";
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(bytes.byteLength),
        // Documento de mercadeo: se puede cachear, pero no se indexa.
        "Cache-Control": "public, max-age=300",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (error) {
    console.error("[pitch/pdf] no se pudo componer el one-pager:", error);
    return new Response(JSON.stringify({ error: "No se pudo generar el PDF." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
