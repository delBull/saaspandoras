import postgres from "postgres";
import { announceDiscord } from "./announce";
import { recordActionEvent } from "@/lib/governance/action-ledger";

/**
 * Cola y publicador de Facebook Page (texto, foto y Reels).
 *
 * Tabla `facebook_posts` (aditiva, análoga a `x_posts`) con compuerta de
 * aprobación humana (`approved = true`). El token se deriva del token de
 * sistema + page id para Pandora's, igual que IG; no se hereda de otro tenant.
 *
 * Reels: Meta exige 3 pasos — start en `/{page-id}/video_reels`, subida a
 * `rupload.facebook.com` con `file_url`, y finish con `video_state=PUBLISHED`.
 */

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 3, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

let ready: Promise<unknown> | null = null;
export async function ensureFacebookPosts() {
  if (!ready) {
    ready = sql()`
      create table if not exists facebook_posts (
        id                uuid primary key default gen_random_uuid(),
        canonical_org_id  text not null,
        series            text not null,
        format            text not null check (format in ('post','photo','reel','reel_largo','video')),
        caption           text not null,
        media_url         text,
        thumbnail_url     text,
        permalink         text,
        scheduled_at      timestamptz not null,
        status            text not null default 'pending'
                          check (status in ('pending','publishing','published','failed','skipped','draft')),
        publish_state     text not null default 'PUBLISHED'
                          check (publish_state in ('PUBLISHED','DRAFT')),
        alt_text          text,
        fb_post_id        text,
        error             text,
        approved          boolean not null default false,
        approved_by       text,
        approved_at       timestamptz,
        created_at        timestamptz default now(),
        updated_at        timestamptz default now(),
        unique (canonical_org_id, series)
      )
    `
      .then(() => sql()`alter table facebook_posts add column if not exists publish_state text not null default 'PUBLISHED'`)
      .then(() => sql()`alter table facebook_posts add column if not exists alt_text text`)
      .then(() =>
        sql().unsafe(
          `alter table facebook_posts drop constraint if exists facebook_posts_status_check;
           alter table facebook_posts add constraint facebook_posts_status_check check (status in ('pending','publishing','published','failed','skipped','draft'));
           alter table facebook_posts drop constraint if exists facebook_posts_publish_state_check;
           alter table facebook_posts add constraint facebook_posts_publish_state_check check (publish_state in ('PUBLISHED','DRAFT'));`,
        ),
      )
      .then(() =>
        sql()`create index if not exists facebook_posts_due_idx on facebook_posts (status, approved, scheduled_at)`,
      )
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}

const GRAPH = "https://graph.facebook.com/v21.0";

type PageCredentials = { pageId: string; pageToken: string };
const pageCache = new Map<string, { at: number; value: PageCredentials }>();
const PAGE_CACHE_MS = 5 * 60 * 1000;

function envSuffix(orgId: string): string {
  return String(orgId || "").toUpperCase().replace(/[^A-Z0-9]/g, "_");
}

export async function resolvePageCredentials(orgId: string): Promise<PageCredentials> {
  const cached = pageCache.get(orgId);
  if (cached && Date.now() - cached.at < PAGE_CACHE_MS) return cached.value;

  const suffix = envSuffix(orgId);
  const explicitToken =
    process.env[`META_FB_PAGE_TOKEN_${suffix}`] ||
    (orgId === "pandoras" ? process.env.FACEBOOK_PAGE_ACCESS_TOKEN : undefined);
  const pageId =
    process.env[`META_FB_PAGE_ID_${suffix}`] ||
    (orgId === "pandoras" ? process.env.PANDORAS_META_PAGE_ID : undefined);
  if (!pageId) throw new Error(`NOT_CONFIGURED: falta page id de Facebook para ${orgId}`);
  if (explicitToken) {
    const value = { pageId: pageId.trim(), pageToken: explicitToken.trim() };
    pageCache.set(orgId, { at: Date.now(), value });
    return value;
  }

  const systemToken =
    process.env[`META_FB_SYSTEM_TOKEN_${suffix}`] ||
    (orgId === "pandoras" ? process.env.PANDORAS_META_SYSTEM_ACCESS_TOKEN : undefined);
  if (!systemToken) throw new Error(`NOT_CONFIGURED: falta token de Facebook para ${orgId}`);

  const res = await fetch(
    `${GRAPH}/${encodeURIComponent(pageId)}?fields=access_token&access_token=${encodeURIComponent(systemToken)}`,
    { cache: "no-store", signal: AbortSignal.timeout(15000) },
  );
  const payload = (await res.json().catch(() => null)) as { access_token?: string; error?: { message?: string } } | null;
  if (!res.ok || !payload?.access_token) {
    throw new Error(`Facebook page token ${res.status}: ${payload?.error?.message?.slice(0, 160) ?? "sin access_token"}`);
  }
  const value = { pageId: pageId.trim(), pageToken: payload.access_token.trim() };
  pageCache.set(orgId, { at: Date.now(), value });
  return value;
}

async function graphPost(path: string, fields: Record<string, string>): Promise<Record<string, any>> {
  const res = await fetch(`${GRAPH}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  const payload = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok || payload.error) {
    const msg = payload?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Facebook ${res.status}: ${String(msg).slice(0, 220)}`);
  }
  return payload;
}

async function publishFacebookRow(row: {
  canonical_org_id: string;
  series: string;
  format: string;
  caption: string;
  media_url: string | null;
  thumbnail_url: string | null;
  publish_state?: string | null;
}): Promise<{ fbPostId: string; permalink: string; draft?: boolean }> {
  const { pageId, pageToken } = await resolvePageCredentials(row.canonical_org_id);
  const caption = row.caption.trim();
  const format = row.format;

  if (format === "reel" || format === "reel_largo" || format === "video") {
    if (!row.media_url) throw new Error("MEDIA_URL_REQUIRED_FOR_VIDEO");
    // 1) start upload session
    const start = await graphPost(`${encodeURIComponent(pageId)}/video_reels`, {
      upload_phase: "start",
      access_token: pageToken,
    });
    const videoId = String(start.video_id ?? "").trim();
    const uploadUrl = String(start.upload_url ?? "").trim();
    if (!videoId || !uploadUrl) throw new Error("Facebook video_reels no devolvió video_id/upload_url");

    // 2) upload hosted file (Meta fetches the URL; do not send bytes from here)
    const uploadRes = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${pageToken}`,
        file_url: row.media_url,
      },
      signal: AbortSignal.timeout(60000),
    });
    const uploadPayload = (await uploadRes.json().catch(() => ({}))) as Record<string, any>;
    if (!uploadRes.ok || uploadPayload.success === false || uploadPayload.error) {
      throw new Error(
        `Facebook rupload ${uploadRes.status}: ${String(uploadPayload?.error?.message ?? uploadPayload?.debug_info ?? "upload falló").slice(0, 200)}`,
      );
    }

    // 3) finish + publish (o guardar como borrador para experimentos)
    const draft = (row.publish_state || "PUBLISHED").toUpperCase() === "DRAFT";
    await graphPost(`${encodeURIComponent(pageId)}/video_reels`, {
      upload_phase: "finish",
      video_id: videoId,
      video_state: draft ? "DRAFT" : "PUBLISHED",
      description: caption,
      ...(row.thumbnail_url ? { thumb_url: row.thumbnail_url } : {}),
      access_token: pageToken,
    });
    return {
      fbPostId: videoId,
      permalink: `https://www.facebook.com/reel/${videoId}`,
      draft,
    };
  }

  if (format === "photo" || (format === "post" && row.media_url)) {
    if (!row.media_url) throw new Error("MEDIA_URL_REQUIRED_FOR_PHOTO");
    const result = await graphPost(`${encodeURIComponent(pageId)}/photos`, {
      url: row.media_url,
      caption,
      access_token: pageToken,
    });
    const postId = String(result.post_id ?? result.id ?? "").trim();
    if (!postId) throw new Error("Facebook photos no devolvió id");
    return { fbPostId: postId, permalink: `https://www.facebook.com/${postId}` };
  }

  const result = await graphPost(`${encodeURIComponent(pageId)}/feed`, {
    message: caption,
    access_token: pageToken,
  });
  const postId = String(result.id ?? "").trim();
  if (!postId) throw new Error("Facebook feed no devolvió id");
  return { fbPostId: postId, permalink: `https://www.facebook.com/${postId}` };
}

/**
 * Alerta operativa cuando un Reel queda como BORRADOR en Facebook.
 * No publica nada: indica exactamente qué revisar en Meta y cómo continuar.
 */
export async function notifyFacebookDraft(input: {
  org: string;
  series: string;
  format: string;
  caption: string;
  mediaUrl: string | null;
  fbPostId: string;
  permalink: string;
  altText?: string | null;
}): Promise<void> {
  const captionPreview = input.caption.trim().split("\n")[0]?.slice(0, 140) ?? "";
  const lines = [
    `<b>📘 Borrador de Facebook listo para revisar</b>`,
    `Organización: ${input.org}`,
    `Pieza: ${input.series} · ${input.format}`,
    `Copy: ${captionPreview}`,
    `Video: ${input.mediaUrl ?? "—"}`,
    `ID Facebook: ${input.fbPostId}`,
    `Enlace del borrador: ${input.permalink}`,
    input.altText ? `Alt text: ${input.altText}` : "",
    "",
    "<b>Qué hacer (manual):</b>",
    "1. Abrir Meta Business Suite → Contenido → Borradores de la Página.",
    "2. Revisar video, portada y copy. Si está aprobado, publicar o programar desde Meta.",
    "3. Si no está listo, descartar/corregir y volver a crear el borrador.",
    "No se publicó nada automáticamente.",
  ].filter(Boolean);
  const text = lines.join("\n");
  try {
    if (input.org === "pandoras") {
      const { notifyTeamTelegram } = await import("@/lib/nexus/telegram-notify");
      await notifyTeamTelegram(text);
    } else {
      const { notifyTenantTelegram } = await import("@/lib/nexus/telegram-notify");
      await notifyTenantTelegram(input.org, text);
    }
  } catch (error) {
    // La pieza ya existe como borrador en Meta; el fallo de aviso queda en logs
    // y no convierte el borrador en publicado.
    console.warn("[facebook-publisher] no se pudo avisar borrador:", error instanceof Error ? error.message : error);
  }
}

export async function publishFacebookDue(orgId: string | null = null, dryRun = false, limit = 2) {
  await ensureFacebookPosts();
  const db = sql();
  const due = await db<
    Array<{
      id: string;
      canonical_org_id: string;
      series: string;
      format: string;
      caption: string;
      media_url: string | null;
      thumbnail_url: string | null;
      publish_state: string | null;
      alt_text: string | null;
      approved_by: string | null;
    }>
  >`
    select id, canonical_org_id, series, format, caption, media_url, thumbnail_url, publish_state, alt_text, approved_by
    from facebook_posts
    where (${orgId}::text is null or canonical_org_id = ${orgId})
      and status = 'pending' and approved = true
      and scheduled_at <= now()
    order by scheduled_at limit ${limit}
  `;

  if (dryRun || !due.length) {
    return { dryRun: true, checked: due.length, series: due.map((row) => row.series) };
  }

  const results: Array<{ series: string; ok: boolean; fbPostId?: string; permalink?: string; error?: string }> = [];
  for (const row of due) {
    await db`update facebook_posts set status = 'publishing', updated_at = now() where id = ${row.id}`;
    try {
      const published = await publishFacebookRow(row);
      const nextStatus = published.draft ? "draft" : "published";
      await db`
        update facebook_posts
           set status = ${nextStatus},
               fb_post_id = ${published.fbPostId},
               permalink = ${published.permalink},
               error = null,
               updated_at = now()
         where id = ${row.id}
      `;
      if (!published.draft) {
        await announceDiscord({
          platform: "facebook",
          title: row.caption.split("\n")[0]?.slice(0, 90) ?? row.series,
          url: published.permalink,
          org: row.canonical_org_id,
        });
      } else {
        await notifyFacebookDraft({
          org: row.canonical_org_id,
          series: row.series,
          format: row.format,
          caption: row.caption,
          mediaUrl: row.media_url,
          fbPostId: published.fbPostId,
          permalink: published.permalink,
          altText: row.alt_text,
        });
      }
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.facebook",
        status: published.draft ? "PROPOSED" : "EXECUTED",
        resourceScope: `facebook_posts:${row.id}`,
        proposedBy: "cron:publish-facebook",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, fbPostId: published.fbPostId, permalink: published.permalink, draft: Boolean(published.draft) },
      });
      results.push({
        series: row.series,
        ok: true,
        fbPostId: published.fbPostId,
        permalink: published.permalink,
        ...(published.draft ? { draft: true } : {}),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "error";
      await db`
        update facebook_posts
           set status = 'failed',
               error = ${message.slice(0, 300)},
               updated_at = now()
         where id = ${row.id}
      `;
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.facebook",
        status: "FAILED",
        resourceScope: `facebook_posts:${row.id}`,
        proposedBy: "cron:publish-facebook",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, error: message.slice(0, 300) },
      });
      results.push({ series: row.series, ok: false, error: message.slice(0, 160) });
      void import("@/lib/nexus/telegram-notify")
        .then(({ notifyTeamTelegram }) =>
          notifyTeamTelegram(
            `<b>Pieza fallida en Facebook</b>\nPieza: ${row.series}\nError: ${message.slice(0, 200)}`,
          ),
        )
        .catch(() => undefined);
    }
  }
  return { dryRun: false, checked: due.length, results };
}
