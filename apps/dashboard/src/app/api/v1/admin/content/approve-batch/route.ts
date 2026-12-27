import { NextResponse } from "next/server";
import postgres from "postgres";
import { db } from "@saasfly/db";
import { nexusAuditEvents } from "@saasfly/db/schema";
import { getNexusAuthContext } from "@saasfly/shared";
import { requireNexusAdmin } from "@saasfly/hermes-core/src/nexus/collaborators-service";
import { ensureXPosts } from "@/lib/content/x-publisher";
import { ensureFacebookPosts } from "@/lib/content/facebook-publisher";
import { normalizeOrgSlug } from "@/lib/governance/autonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `POST /api/v1/admin/content/approve-batch`
 *
 * Aprueba o rechaza un lote de piezas en una sola operación. Existe porque
 * aprobar de una en una garantiza que la cola se quede sin revisar: el lote se
 * aprueba el lunes y el cron publica el resto de la semana sin nadie delante.
 *
 * Reglas:
 *  - sólo administración autenticada; el actor queda en `approved_by`;
 *  - sólo piezas `pending` de la organización indicada;
 *  - sin actor identificable no se aprueba (no habría evidencia);
 *  - el cambio queda en `nexus_audit_events`.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20 });
  }
  return client;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const isAdmin = await requireNexusAdmin();
  if (!isAdmin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const auth = await getNexusAuthContext(new Headers(request.headers), null, "NEXUS");
  if (!auth.collaboratorId) {
    // Sin actor no hay `approved_by` ni auditoría: se falla cerrado.
    return NextResponse.json({ error: "NO_ACTOR_IDENTITY" }, { status: 403 });
  }

  let body: { org?: unknown; platform?: unknown; ids?: unknown; decision?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  const org = normalizeOrgSlug(typeof body.org === "string" ? body.org : "pandoras");
  // El admin de plataforma sólo aprueba el contenido de Pandora's. Cada tenant
  // aprueba el suyo desde su portal (endpoint tenant-scoped); aquí no se
  // administra el contenido interno de otros tenants.
  if (org !== "pandoras") {
    return NextResponse.json({ error: "ADMIN_SCOPE_ONLY_PANDORAS" }, { status: 403 });
  }
  const platform = String(body.platform ?? "").toLowerCase();
  const decision = String(body.decision ?? "").toUpperCase();
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string") : [];
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 280) : null;

  if (!["ig", "x", "facebook"].includes(platform)) {
    return NextResponse.json({ error: "INVALID_PLATFORM" }, { status: 400 });
  }
  if (!["APPROVE", "REJECT"].includes(decision)) {
    return NextResponse.json({ error: "INVALID_DECISION" }, { status: 400 });
  }
  if (!ids.length || ids.length > 200 || ids.some((id) => !UUID_RE.test(id))) {
    return NextResponse.json({ error: "INVALID_IDS" }, { status: 400 });
  }

  const approved = decision === "APPROVE";
  const actor = auth.email || auth.wallet || `collaborator:${auth.collaboratorId}`;

  try {
    if (platform === "x") await ensureXPosts();
    if (platform === "facebook") await ensureFacebookPosts();
    const table = platform === "x" ? "x_posts" : platform === "facebook" ? "facebook_posts" : "content_publications";
    const pg = sql();

    const rows = await pg<Array<{ id: string }>>`
      update ${pg(table)}
         set approved = ${approved},
             approved_by = ${actor},
             approved_at = now(),
             updated_at = now()
       where id = any(${ids}::uuid[])
         and canonical_org_id = ${org}
         and status = 'pending'
      returning id
    `;

    await db.insert(nexusAuditEvents).values({
      actorIdentityId: auth.collaboratorId,
      canonicalOrgId: `org_${org}`,
      eventType: "CONTENT_BATCH_DECIDED",
      resourceType: platform === "x" ? "x_posts" : platform === "facebook" ? "facebook_posts" : "content_publications",
      resourceId: `${rows.length} piezas`,
      action: approved ? "APPROVE_BATCH" : "REJECT_BATCH",
      previousState: { ids },
      newState: { approved, approvedBy: actor, count: rows.length, note },
      result: "SUCCESS",
    });

    return NextResponse.json({
      ok: true,
      platform,
      org,
      decision,
      updated: rows.length,
      requested: ids.length,
      approvedBy: actor,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "error";
    console.error("[content/approve-batch]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
