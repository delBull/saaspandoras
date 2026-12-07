import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { isOperator } from "@/lib/integrations/x-oauth";
import { ensureXPosts } from "@/lib/content/x-publisher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Item = { series: string; format: string; text: string; thread?: string[]; imageUrl?: string; scheduledAt: string };

/** POST /api/v1/admin/x/seed — carga la cola de X (idempotente por serie). */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ ok: false, error: "sin DATABASE_URL" }, { status: 500 });

  let body: { orgId?: string; items?: Item[] };
  try {
    body = (await req.json()) as { orgId?: string; items?: Item[] };
  } catch {
    return NextResponse.json({ ok: false, error: "json inválido" }, { status: 400 });
  }
  const orgId = body.orgId || "pandoras";
  const items = body.items ?? [];
  if (!items.length) return NextResponse.json({ ok: false, error: "sin items" }, { status: 400 });

  await ensureXPosts();
  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  try {
    for (const item of items) {
      await sql`
        insert into x_posts (canonical_org_id, series, format, text, thread, image_url, scheduled_at)
        values (${orgId}, ${item.series}, ${item.format}, ${item.text}, ${sql.json(item.thread ?? [])},
                ${item.imageUrl ?? null}, ${item.scheduledAt})
        on conflict (canonical_org_id, series) do update set
          format = excluded.format, text = excluded.text, thread = excluded.thread,
          image_url = excluded.image_url, scheduled_at = excluded.scheduled_at, updated_at = now()
        where x_posts.status <> 'published'
      `;
    }
    return NextResponse.json({ ok: true, orgId, processed: items.length });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "error" }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
