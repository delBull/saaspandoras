import { NextResponse, type NextRequest } from "next/server";
import { isOperator } from "@/lib/integrations/x-oauth";
import { setApproval } from "@/lib/content/publications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/v1/admin/content/approve  { orgId?, series, approved } */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { orgId?: string; series?: string; approved?: boolean };
  try {
    body = (await req.json()) as { orgId?: string; series?: string; approved?: boolean };
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  if (!body.series || typeof body.approved !== "boolean") {
    return NextResponse.json({ ok: false, error: "faltan series o approved" }, { status: 400 });
  }
  const orgId = (body.orgId || "pandoras").trim().toLowerCase().replace(/^org_/, "");
  // La aprobación de contenido de otros tenants corresponde a su portal.
  // El admin sólo aprueba el contenido propio de Pandora's.
  if (orgId !== "pandoras") {
    return NextResponse.json(
      { ok: false, error: "ADMIN_SCOPE_ONLY_PANDORAS" },
      { status: 403 },
    );
  }
  try {
    const row = await setApproval(orgId, body.series, body.approved, "portal");
    return NextResponse.json({ ok: true, row });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "error" }, { status: 500 });
  }
}
