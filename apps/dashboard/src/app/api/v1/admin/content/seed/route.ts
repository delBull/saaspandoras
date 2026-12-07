import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { isOperator } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Item = {
  series: string;
  title: string;
  kind: "reel" | "carousel" | "story";
  scheduledAt: string;
  caption?: string;
  igAudio?: string;
  approved?: boolean;
  media: Array<{ type: "video" | "cover" | "image"; url: string }>;
};

/**
 * POST /api/v1/admin/content/seed
 * Carga el calendario en `content_publications`. Idempotente por (org, series):
 * actualiza fecha, media y caption, y no toca las ya publicadas.
 */
export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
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

  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  let inserted = 0;
  try {
    await sql`insert into content_settings (canonical_org_id) values (${orgId}) on conflict do nothing`;
    for (const item of items) {
      const cover = item.media.find((part) => part.type === "cover")?.url ?? null;
      await sql`
        insert into content_publications
          (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, ig_audio, approved)
        values
          (${orgId}, ${item.series}, ${item.title}, ${item.kind}, ${item.scheduledAt},
           ${sql.json(item.media)}, ${cover}, ${item.caption ?? null}, ${item.igAudio ?? null}, ${item.approved ?? false})
        on conflict (canonical_org_id, series) do update set
          title = excluded.title,
          kind = excluded.kind,
          scheduled_at = excluded.scheduled_at,
          media_urls = excluded.media_urls,
          cover_url = excluded.cover_url,
          caption = excluded.caption,
          ig_audio = excluded.ig_audio,
          approved = excluded.approved,
          updated_at = now()
        where content_publications.status <> 'published'
      `;
      inserted += 1;
    }
    return NextResponse.json({ ok: true, orgId, processed: inserted });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
