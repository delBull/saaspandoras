import postgres from "postgres";
import { ensureFacebookPosts, resolvePageCredentials } from "./facebook-publisher";

/**
 * Métricas de Facebook por ventana (24 h, 72 h, 168 h) para piezas publicadas.
 *
 * Usa los campos reales disponibles en Graph v21:
 *  - `views` del video/post
 *  - `likes.summary(true)` y `comments.summary(true)`
 *  - `video_insights` (plays de Reel y métricas extra)
 * Guarda una fila por pieza y ventana en `fb_metrics`; nunca inventa valores:
 * un campo ausente queda null.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 2, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

let ready: Promise<unknown> | null = null;
export async function ensureFbMetrics() {
  if (!ready) {
    ready = sql()`
      create table if not exists fb_metrics (
        id bigserial primary key,
        fb_post_id uuid not null references facebook_posts(id) on delete cascade,
        window_hours int not null check (window_hours in (24,72,168)),
        views int,
        likes int,
        comments int,
        plays int,
        extra jsonb not null default '{}'::jsonb,
        captured_at timestamptz not null default now(),
        unique (fb_post_id, window_hours)
      )
    `.catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Math.round(Number(value));
  return null;
}

export async function collectFbDue(orgId: string | null = null) {
  await ensureFacebookPosts();
  await ensureFbMetrics();
  const db = sql();
  const candidates = await db<
    Array<{ id: string; canonical_org_id: string; series: string; fb_post_id: string; published_at: string }>
  >`
    select id, canonical_org_id, series, fb_post_id, updated_at as published_at
    from facebook_posts
    where (${orgId}::text is null or canonical_org_id = ${orgId})
      and status = 'published'
      and fb_post_id is not null
      and updated_at > now() - interval '8 days'
  `;
  if (!candidates.length) return { checked: 0, captured: 0, skipped: 0, failed: 0 };

  let captured = 0;
  let skipped = 0;
  let failed = 0;
  const credsCache = new Map<string, { pageId: string; pageToken: string }>();

  for (const post of candidates) {
    const ageHours = (Date.now() - new Date(post.published_at).getTime()) / 3_600_000;
    const dueWindows = [24, 72, 168].filter((w) => ageHours >= w);
    if (!dueWindows.length) continue;
    const existing = await db<Array<{ window_hours: number }>>`
      select window_hours from fb_metrics where fb_post_id = ${post.id}
    `;
    const have = new Set(existing.map((r) => Number(r.window_hours)));
    const windows = dueWindows.filter((w) => !have.has(w));
    if (!windows.length) {
      skipped += 1;
      continue;
    }
    try {
      let creds = credsCache.get(post.canonical_org_id);
      if (!creds) {
        creds = await resolvePageCredentials(post.canonical_org_id);
        credsCache.set(post.canonical_org_id, creds);
      }
      const url =
        `https://graph.facebook.com/v21.0/${encodeURIComponent(post.fb_post_id)}` +
        `?fields=views,likes.summary(true),comments.summary(true),video_insights&access_token=${encodeURIComponent(creds.pageToken)}`;
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20000) });
      const payload = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok || payload.error) {
        throw new Error(`Facebook metrics ${res.status}: ${String(payload?.error?.message ?? "error").slice(0, 160)}`);
      }
      const likes = numberOrNull(payload?.likes?.summary?.total_count);
      const comments = numberOrNull(payload?.comments?.summary?.total_count);
      const views = numberOrNull(payload?.views);
      const insightMap: Record<string, unknown> = {};
      const insightData = Array.isArray(payload?.video_insights?.data) ? payload.video_insights.data : [];
      for (const item of insightData) {
        if (!item || typeof item.name !== "string") continue;
        insightMap[item.name] = item.values?.[0]?.value ?? null;
      }
      const plays =
        numberOrNull(insightMap.fb_reels_total_plays) ??
        numberOrNull(insightMap.blue_reels_play_count) ??
        null;
      for (const window of windows) {
        await db`
          insert into fb_metrics (fb_post_id, window_hours, views, likes, comments, plays, extra)
          values (${post.id}, ${window}, ${views}, ${likes}, ${comments}, ${plays}, ${JSON.stringify(insightMap)}::jsonb)
          on conflict (fb_post_id, window_hours) do nothing
        `;
        captured += 1;
      }
    } catch (err) {
      failed += 1;
      console.warn(`[fb-metrics] ${post.series}:`, err instanceof Error ? err.message : err);
    }
  }
  return { checked: candidates.length, captured, skipped, failed };
}
