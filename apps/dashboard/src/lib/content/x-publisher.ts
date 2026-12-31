import postgres from "postgres";
import { getValidAccessToken, uploadMedia } from "@/lib/integrations/x-oauth";
import { announceDiscord } from "./announce";
import { recordActionEvent } from "@/lib/governance/action-ledger";

/**
 * Cola y publicador de X.
 *
 * Texto primero: adjuntar imagen usa `/2/media/upload`, que depende del tier de
 * la API. Cuando el saldo esté, se añade la tarjeta como adjunto; hasta entonces
 * la tarjeta va enlazada o se sube a mano.
 */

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

let ready: Promise<unknown> | null = null;
export async function ensureXPosts() {
  if (!ready) {
    ready = sql()`
      create table if not exists x_posts (
        id             uuid primary key default gen_random_uuid(),
        canonical_org_id text not null,
        series         text not null,
        format         text not null check (format in ('ficha','cita','dato','plano','hilo')),
        text           text not null,
        thread         jsonb not null default '[]',
        image_url      text,
        scheduled_at   timestamptz not null,
        status         text not null default 'pending'
                       check (status in ('pending','publishing','published','failed','skipped')),
        tweet_id       text,
        error          text,
        created_at     timestamptz default now(),
        updated_at     timestamptz default now(),
        unique (canonical_org_id, series)
      )
    `
      .then(() => sql()`
        alter table x_posts
          add column if not exists approved boolean not null default false,
          add column if not exists approved_by text,
          add column if not exists approved_at timestamptz
      `)
      .then(() =>
        // La pregunta abierta del sábado es un formato propio: se amplía el
        // dominio del check en vez de disfrazarla de ficha. Va en una sola
        // sentencia (simple query) para que el drop y el add sean atómicos: si
        // algo falla, la tabla conserva la restricción anterior.
        sql().unsafe(
          `alter table x_posts drop constraint if exists x_posts_format_check;
           alter table x_posts add constraint x_posts_format_check
             check (format in ('ficha','cita','dato','plano','hilo','open_question'))`,
        ),
      )
      .then(() => sql()`
        -- Las piezas que ya estaban en cola **antes de la compuerta** se
        -- consideran aprobadas (su publicación ya estaba decidida). El corte es
        -- fijo: una pieza nueva jamás se auto-aprueba por volver a correr esto.
        update x_posts
           set approved = true
         where approved_at is null
           and created_at < timestamptz '2026-12-09 00:00:00+00'
           and status in ('pending', 'published')
      `)
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}

async function postTweet(token: string, text: string, replyTo?: string, mediaIds?: string[]) {
  const body: Record<string, unknown> = { text };
  if (replyTo) body.reply = { in_reply_to_tweet_id: replyTo };
  if (mediaIds?.length) body.media = { media_ids: mediaIds };
  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as { data?: { id?: string }; detail?: string; title?: string };
  if (!response.ok) throw new Error(`X post ${response.status}: ${payload.detail ?? payload.title ?? "error"}`);
  return String(payload.data?.id);
}

/**
 * La cuenta de X configurada es la de Pandora's (`X_DEFAULT_ORG_ID`), aunque la
 * pieza pertenezca a un tenant (p. ej. `snarai`). El contenido se filtra por su
 * `canonical_org_id`, pero el token se resuelve con la organización dueña de la
 * integración de X.
 */
function xCredentialOrg(): string {
  return process.env.X_DEFAULT_ORG_ID || "pandoras";
}

export async function publishXDue(orgId: string | null = null, dryRun = false, limit = 2) {
  await ensureXPosts();
  const db = sql();
  const due = await db<Array<{ id: string; canonical_org_id: string; series: string; text: string; thread: string[]; image_url: string | null; approved_by: string | null }>>`
    select id, canonical_org_id, series, text, thread, image_url, approved_by
    from x_posts
    where (${orgId}::text is null or canonical_org_id = ${orgId})
      and status = 'pending' and approved = true
      and scheduled_at <= now()
    order by scheduled_at limit ${limit}
  `;

  if (dryRun || !due.length) {
    return { dryRun: true, checked: due.length, series: due.map((row) => row.series) };
  }

  const credentialOrg = xCredentialOrg();
  const token = await getValidAccessToken(credentialOrg);
  const results: Array<{ series: string; ok: boolean; tweetId?: string; error?: string }> = [];

  for (const row of due) {
    await db`update x_posts set status = 'publishing', updated_at = now() where id = ${row.id}`;
    try {
      const media = row.image_url ? [await uploadMedia(credentialOrg, row.image_url)] : undefined;
      const first = await postTweet(token, row.text, undefined, media);
      let cursor = first;
      for (const part of row.thread ?? []) {
        cursor = await postTweet(token, part, cursor);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      await db`update x_posts set status = 'published', tweet_id = ${first}, error = null, updated_at = now() where id = ${row.id}`;
      await announceDiscord({
        platform: "x",
        title: row.text.split("\n")[0]?.slice(0, 90) ?? row.series,
        url: `https://x.com/pandorasfinance/status/${first}`,
        org: row.canonical_org_id,
      });
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.x",
        status: "EXECUTED",
        resourceScope: `x_posts:${row.id}`,
        proposedBy: "cron:publish-x",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, tweetId: first },
      });
      results.push({ series: row.series, ok: true, tweetId: first });
    } catch (err) {
      const message = err instanceof Error ? err.message : "error";
      await recordActionEvent({
        orgId: row.canonical_org_id,
        actionType: "content.publish.x",
        status: "FAILED",
        resourceScope: `x_posts:${row.id}`,
        proposedBy: "cron:publish-x",
        approvedBy: row.approved_by ?? "unknown",
        result: { series: row.series, error: message.slice(0, 300) },
      });
      // Sin créditos en la API no se quema la cola: la pieza vuelve a pendiente
      // y se corta la tanda hasta que haya saldo.
      const noCredits = message.includes("402") || message.includes("credits depleted");
      await db`update x_posts
               set status = ${noCredits ? "pending" : "failed"},
                   error = ${message.slice(0, 300)},
                   updated_at = now()
               where id = ${row.id}`;
      results.push({ series: row.series, ok: false, error: message.slice(0, 160) });
      // Un fallo de publicación en X no puede quedar mudo en la consola.
      void import("@/lib/nexus/telegram-notify")
        .then(({ notifyTeamTelegram }) =>
          notifyTeamTelegram(
            noCredits
              ? `<b>X sin créditos: cola en espera</b>\nPieza: ${row.series}\nNo se publicó y volvió a pending.`
              : `<b>Pieza fallida en X</b>\nPieza: ${row.series}\nError: ${message.slice(0, 200)}`,
          ),
        )
        .catch(() => undefined);
      if (noCredits) break;
    }
  }

  return { dryRun: false, checked: due.length, results };
}

/**
 * Métricas de X por ventana (24 h, 72 h, 168 h).
 *
 * Una lectura por pieza y ventana: tres peticiones por post en toda su vida.
 * `impressions` viene en `non_public_metrics`, que exige contexto de usuario.
 */
export async function collectXDue(orgId: string | null = null) {
  await ensureXPosts();
  const db = sql();
  await db`
    create table if not exists x_metrics (
      id bigserial primary key,
      x_post_id uuid not null references x_posts(id) on delete cascade,
      window_hours int not null check (window_hours in (24,72,168)),
      impressions int, likes int, replies int, reposts int, clicks int,
      captured_at timestamptz not null default now(),
      unique (x_post_id, window_hours)
    )
  `;

  const candidates = await db<Array<{ id: string; canonical_org_id: string; tweet_id: string; published_at: string }>>`
    select p.id, p.canonical_org_id, p.tweet_id, p.updated_at as published_at
    from x_posts p
    where (${orgId}::text is null or p.canonical_org_id = ${orgId})
      and p.status = 'published'
      and p.tweet_id is not null
      and p.updated_at > now() - interval '8 days'
  `;

  if (!candidates.length) return { checked: 0, captured: 0 };

  const token = await getValidAccessToken(xCredentialOrg());
  let captured = 0;

  for (const post of candidates) {
    const ageHours = (Date.now() - new Date(post.published_at).getTime()) / 3_600_000;
    for (const window of [24, 72, 168]) {
      if (ageHours < window) continue;
      const exists = await db`select 1 from x_metrics where x_post_id = ${post.id} and window_hours = ${window}`;
      if (exists.length) continue;

      const response = await fetch(
        `https://api.x.com/2/tweets/${post.tweet_id}?tweet.fields=public_metrics,non_public_metrics`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) continue;
      const payload = (await response.json()) as {
        data?: { public_metrics?: Record<string, number>; non_public_metrics?: Record<string, number> };
      };
      const pub = payload.data?.public_metrics ?? {};
      const priv = payload.data?.non_public_metrics ?? {};

      await db`
        insert into x_metrics (x_post_id, window_hours, impressions, likes, replies, reposts, clicks)
        values (${post.id}, ${window}, ${priv.impression_count ?? null}, ${pub.like_count ?? null},
                ${pub.reply_count ?? null}, ${pub.retweet_count ?? null}, ${priv.url_link_clicks ?? null})
        on conflict (x_post_id, window_hours) do nothing
      `;
      captured += 1;
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }

  return { checked: candidates.length, captured };
}
