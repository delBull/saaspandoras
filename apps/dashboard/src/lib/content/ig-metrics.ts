import postgres from "postgres";

/**
 * Métricas de Instagram por ventana (24 h, 72 h, 168 h).
 *
 * Una lectura por pieza y ventana: tres peticiones en la vida de cada post.
 * Se guarda en `content_metrics`, que ya tiene `unique (publication_id, window_hours)`.
 */

function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
}

const GRAPH = "https://graph.instagram.com/v21.0";
const METRICS = "reach,saved,shares,comments,total_interactions";

export async function collectIgDue(orgId = "pandoras") {
  const token = process.env.META_IG_ACCESS_TOKEN_SNARAI || "";
  if (!token) throw new Error("NOT_CONFIGURED: falta META_IG_ACCESS_TOKEN_SNARAI");

  const db = sql();
  const captured: Array<{ series: string; window: number; ok: boolean }> = [];
  try {
    const posts = await db<Array<{ id: string; series: string; media_id: string; published_at: string }>>`
      select id, series, media_id, published_at
      from content_publications
      where canonical_org_id = ${orgId}
        and status = 'published'
        and media_id is not null
        and published_at > now() - interval '8 days'
    `;
    if (!posts.length) return { checked: 0, captured: 0 };

    for (const post of posts) {
      const ageHours = (Date.now() - new Date(post.published_at).getTime()) / 3_600_000;
      for (const window of [24, 72, 168]) {
        if (ageHours < window) continue;
        const exists = await db`select 1 from content_metrics where publication_id = ${post.id} and window_hours = ${window}`;
        if (exists.length) continue;

        const response = await fetch(
          `${GRAPH}/${post.media_id}/insights?metric=${METRICS}&access_token=${token}`,
        );
        if (!response.ok) {
          captured.push({ series: post.series, window, ok: false });
          continue;
        }
        const payload = (await response.json()) as { data?: Array<{ name: string; values?: Array<{ value?: number }> }> };
        const value = (name: string) =>
          payload.data?.find((entry) => entry.name === name)?.values?.[0]?.value ?? null;

        await db`
          insert into content_metrics
            (publication_id, window_hours, reach, saves, shares, comments, raw)
          values (${post.id}, ${window}, ${value("reach")}, ${value("saved")}, ${value("shares")},
                  ${value("comments")}, ${db.json(payload as never)})
          on conflict (publication_id, window_hours) do nothing
        `;
        captured.push({ series: post.series, window, ok: true });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    return { checked: posts.length, captured: captured.length, detail: captured };
  } finally {
    await db.end({ timeout: 5 });
  }
}
