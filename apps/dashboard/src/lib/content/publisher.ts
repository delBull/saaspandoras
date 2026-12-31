import postgres from "postgres";
import { announceDiscord } from "./announce";
import { recordActionEvent } from "@/lib/governance/action-ledger";
import { instagramMissingCredentialNames, resolveInstagramPublisherCredentials } from "./instagram-credentials";

/**
 * Publicador de contenido en la nube.
 *
 * Lee `content_publications` y publica lo que ya cumplió su hora. Es el
 * reemplazo de `scripts/publish/run.py`: mismo comportamiento, pero corre en un
 * cron de Vercel y no depende de una Mac ni del scheduler de GitHub (que
 * retrasa las corridas por horas).
 *
 * Idempotente: una fila `published` no se vuelve a tocar, y el worker toma la
 * fila con `for update skip locked` para que dos corridas no se pisen.
 */

const DEFAULT_GRAPH = "https://graph.instagram.com/v21.0";

type MediaPart = { type: "video" | "cover" | "image"; url: string };

export type Publication = {
  id: string;
  canonical_org_id: string;
  series: string;
  title: string;
  kind: "reel" | "carousel" | "story";
  media_urls: MediaPart[];
  cover_url: string | null;
  caption: string | null;
  approved_by?: string | null;
};

let client: ReturnType<typeof postgres> | null = null;
function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 3, idle_timeout: 20 });
  }
  return client;
}

async function credentials(orgSlug: string) {
  const resolved = await resolveInstagramPublisherCredentials(orgSlug);
  if (!resolved) {
    throw new Error(
      `NOT_CONFIGURED: faltan credenciales de Instagram para ${orgSlug}: ${instagramMissingCredentialNames(orgSlug).join(", ")} (o PANDORAS_META_SYSTEM_ACCESS_TOKEN + PANDORAS_META_PAGE_ID)`,
    );
  }
  return {
    token: resolved.token,
    ig: resolved.igUserId,
    graph: (resolved.apiBase || DEFAULT_GRAPH).replace(/\/$/, ""),
  };
}

async function graphPost(graph: string, path: string, params: Record<string, string>) {
  const response = await fetch(`${graph}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const payload = (await response.json()) as Record<string, unknown>;
  if (!response.ok) throw new Error(`IG ${response.status}: ${JSON.stringify(payload).slice(0, 200)}`);
  return payload;
}

async function waitReady(graph: string, container: string, token: string) {
  for (let i = 0; i < 60; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const response = await fetch(`${graph}/${container}?fields=status_code&access_token=${token}`);
    const payload = (await response.json()) as { status_code?: string };
    if (payload.status_code === "FINISHED") return true;
    if (payload.status_code === "ERROR") throw new Error("IG marcó el contenedor como ERROR");
  }
  throw new Error("IG no terminó de procesar el contenedor en 5 minutos");
}

export async function publishNow(row: Publication): Promise<string> {
  const { token, ig, graph } = await credentials(row.canonical_org_id || "pandoras");
  const media = row.media_urls ?? [];
  let container: string;

  if (row.kind === "carousel") {
    const children: string[] = [];
    for (const part of media) {
      const child = await graphPost(graph, `${ig}/media`, {
        image_url: part.url,
        is_carousel_item: "true",
        access_token: token,
      });
      children.push(String(child.id));
    }
    const parent = await graphPost(graph, `${ig}/media`, {
      media_type: "CAROUSEL",
      children: children.join(","),
      caption: row.caption ?? "",
      access_token: token,
    });
    container = String(parent.id);
  } else if (row.kind === "story") {
    const part = media[0];
    if (!part) throw new Error("historia sin media");
    const payload: Record<string, string> = { media_type: "STORIES", access_token: token };
    payload[part.type === "video" ? "video_url" : "image_url"] = part.url;
    const created = await graphPost(graph, `${ig}/media`, payload);
    container = String(created.id);
  } else {
    const video = media.find((part) => part.type === "video");
    if (!video) throw new Error("reel sin video");
    const payload: Record<string, string> = {
      media_type: "REELS",
      video_url: video.url,
      caption: row.caption ?? "",
      share_to_feed: "true",
      access_token: token,
    };
    const cover = media.find((part) => part.type === "cover");
    if (cover) payload.cover_url = cover.url;
    const created = await graphPost(graph, `${ig}/media`, payload);
    container = String(created.id);
  }

  await waitReady(graph, container, token);
  const published = await graphPost(graph, `${ig}/media_publish`, {
    creation_id: container,
    access_token: token,
  });
  return String(published.id);
}

/** Publica todo lo que ya cumplió su hora. Devuelve el resumen de la corrida. */
export async function runDue(limit = 3) {
  const db = sql();
  const due = await db<Publication[]>`
    select id, canonical_org_id, series, title, kind, media_urls, cover_url, caption, approved_by
    from content_publications
    where status = 'pending'
      and approved = true
      and scheduled_at <= now()
      and (locked_until is null or locked_until < now() - interval '10 minutes')
    order by scheduled_at
    limit ${limit}
  `;

  const results: Array<{ series: string; ok: boolean; mediaId?: string; error?: string }> = [];

  for (const row of due) {
    // Reclamo atómico: dos crons solapados pueden seleccionar la misma fila,
    // pero sólo uno gana el UPDATE y publica. El perdedor la salta.
    const claimed = await db<Array<{ id: string }>>`
      update content_publications
         set status = 'publishing',
             locked_until = now() + interval '10 minutes',
             attempts = attempts + 1
       where id = ${row.id}
         and status = 'pending'
         and (locked_until is null or locked_until < now() - interval '10 minutes')
      returning id
    `;
    if (!claimed.length) continue;
    try {
      const mediaId = await publishNow(row);
      await db`update content_publications
               set status = 'published', media_id = ${mediaId}, published_at = now(), error = null, locked_until = null
               where id = ${row.id}`;
      const credentialsForLink = await credentials(row.canonical_org_id || "pandoras");
      const link = await fetch(
        `${credentialsForLink.graph}/${mediaId}?fields=permalink&access_token=${credentialsForLink.token}`,
      )
        .then((response) => (response.ok ? (response.json() as Promise<{ permalink?: string }>) : null))
        .catch(() => null);
      const permalink = (await link)?.permalink ?? null;
      await announceDiscord({ platform: "instagram", title: row.title, url: permalink, org: row.canonical_org_id });
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.instagram",
        status: "EXECUTED",
        resourceScope: `content_publications:${row.id}`,
        proposedBy: "cron:publish-content",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, mediaId, permalink },
      });
      results.push({ series: row.series, ok: true, mediaId });
    } catch (err) {
      const message = err instanceof Error ? err.message : "error";
      await db`update content_publications
               set status = 'failed', error = ${message.slice(0, 300)}, locked_until = null
               where id = ${row.id}`;
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.instagram",
        status: "FAILED",
        resourceScope: `content_publications:${row.id}`,
        proposedBy: "cron:publish-content",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, error: message.slice(0, 300) },
      });
      // Una pieza fallida es una hora de publicación perdida: se avisa.
      // El helper nunca lanza; si Telegram falla, el estado ya quedó en base.
      void import("@/lib/nexus/telegram-notify")
        .then(({ notifyTeamTelegram }) =>
          notifyTeamTelegram(
            [
              "<b>Pieza fallida en Instagram</b>",
              `${row.series} · ${String(row.title ?? "").slice(0, 60)}`,
              `<code>${String(message).slice(0, 180)}</code>`,
              "",
              '<a href="https://dash.pandoras.finance/admin/content">Revisar la cola</a>',
            ].join("\n"),
            { roles: ["SUPER_ADMIN", "ADMIN_OPERATIONS"] },
          ),
        )
        .catch(() => undefined);
      results.push({ series: row.series, ok: false, error: message.slice(0, 200) });
    }
  }

  return { checked: due.length, results };
}
