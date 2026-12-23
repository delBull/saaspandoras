import { NextResponse } from "next/server";
import { requireNexusAdmin } from "@saasfly/hermes-core/src/nexus/collaborators-service";
import { listSeoAiCitations, recordSeoAiCitation } from "@/lib/seo/visibility-automation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Captura real de citas / Query Fan-Outs en motores de IA.
 * Sólo administración; no inventa consultas ni resultados: registra lo que una
 * persona observó en Google/Perplexity/ChatGPT/Gemini con evidencia.
 */
export async function GET(request: Request) {
  const isAdmin = await requireNexusAdmin();
  if (!isAdmin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const url = new URL(request.url);
  const org = (url.searchParams.get("org") || "pandoras").trim().toLowerCase();
  const limit = Number(url.searchParams.get("limit") || 50) || 50;
  try {
    const rows = await listSeoAiCitations(org, limit);
    return NextResponse.json({ ok: true, org, citations: rows });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const isAdmin = await requireNexusAdmin();
  if (!isAdmin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const org = typeof body.org === "string" ? body.org.trim().toLowerCase() : "pandoras";
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const engine = typeof body.engine === "string" ? body.engine.trim() : "";
  const citedUrl = typeof body.citedUrl === "string" ? body.citedUrl.trim() : null;
  const evidenceUrl = typeof body.evidenceUrl === "string" ? body.evidenceUrl.trim() : null;
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : null;
  const cited = body.cited === true;
  if (!org || query.length < 3 || !engine) {
    return NextResponse.json({ error: "org, query y engine son obligatorios" }, { status: 400 });
  }
  try {
    const row = await recordSeoAiCitation({
      organizationSlug: org,
      query: query.slice(0, 500),
      engine: engine.slice(0, 80),
      citedUrl: citedUrl ? citedUrl.slice(0, 500) : null,
      cited,
      evidenceUrl: evidenceUrl ? evidenceUrl.slice(0, 500) : null,
      notes,
    });
    return NextResponse.json({ ok: true, citation: row });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "error" }, { status: 500 });
  }
}
