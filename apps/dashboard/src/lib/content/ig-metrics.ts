import postgres from "postgres";
import { probeMp4DurationMs } from "./video-duration";
import { resolveInstagramPublisherCredentials } from "./instagram-credentials";

/**
 * Métricas de Instagram por ventana (24 h, 72 h, 168 h).
 *
 * Una lectura por pieza y ventana: tres peticiones en la vida de cada post.
 * Se guarda en `content_metrics`, que ya tiene `unique (publication_id, window_hours)`.
 *
 * Una **historia** sólo vive 24 h en la Graph API: si la corrida no cae dentro de
 * esa ventana, la pieza muere sin lectura. Por eso el cron corre cada hora en la
 * franja de publicación (`/api/cron/ig-metrics` explica el horario) y aquí se
 * protege el presupuesto: las piezas más viejas van primero, una historia sin
 * lectura pasadas 48 h se anota como expirada —no se reintenta cada hora hasta 8
 * días— y la corrida se corta a los 90 s informando `deferred`.
 *
 * La Graph API **no** acepta el mismo set de métricas para todos los tipos de
 * media, y una sola métrica inválida tumba la petición completa. Medido contra
 * `graph.instagram.com/v21.0` el 10 dic 2026:
 *
 *   REELS  → reach, saved, shares, comments, total_interactions, likes, views,
 *            reels_skip_rate, ig_reels_avg_watch_time, ig_reels_video_view_total_time
 *            ✗ profile_visits, follows, impressions, navigation
 *   STORY  → reach, shares, total_interactions, profile_visits, follows, replies,
 *            navigation, views
 *            ✗ saved, comments, likes, impressions
 *
 * Por eso se pide el set candidato del tipo, y si la API lo rechaza se prueban
 * las métricas de una en una, se cachea el set soportado por tipo para el resto
 * de la corrida y lo rechazado se registra en `metric_gaps`. Lo que no se puede
 * leer queda en `null` (UNKNOWN), nunca en 0.
 */

function sql() {
  const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
  return postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
}

const GRAPH = "https://graph.instagram.com/v21.0";

/** Métricas que la API acepta en cualquier tipo de media. */
const CORE_METRICS = ["reach", "shares", "total_interactions"];

/** Candidatas por `media_product_type`. */
const CANDIDATE_METRICS: Record<string, string[]> = {
  REELS: [
    "saved",
    "comments",
    "likes",
    "views",
    "reels_skip_rate",
    "ig_reels_avg_watch_time",
    "ig_reels_video_view_total_time",
  ],
  STORY: ["profile_visits", "follows", "replies", "navigation", "views"],
  CAROUSEL_ALBUM: ["saved", "comments", "likes", "views"],
  FEED: ["saved", "comments", "likes", "views"],
};

/** Nuestro `content_publications.kind` → `media_product_type` de la API. */
const KIND_TO_PRODUCT: Record<string, string> = {
  reel: "REELS",
  story: "STORY",
  carousel: "CAROUSEL_ALBUM",
};

type Insights = { values: Map<string, number>; raw: unknown };

type InsightsAttempt =
  | { ok: true; data: Insights }
  | { ok: false; code: number | null; subcode: number | null; message: string };

type GraphError = { error?: { message?: string; code?: number; error_subcode?: number } };

/** Códigos de límite/permiso: no son "métrica no soportada", hay que abortar. */
const FATAL_CODES = new Set([4, 10, 17, 32, 190, 200, 613]);

/**
 * `error_subcode 33` = el objeto no existe o no es accesible. En historias
 * pasadas 24 h el nodo desaparece de la Graph API y no queda nada que leer.
 */
const UNREACHABLE_SUBCODE = 33;

/**
 * Una historia no se puede leer después de 24 h y el nodo desaparece. Pasadas
 * 48 h sin lectura no hay nada que insistir: se anota como expirada en vez de
 * gastar una petición por hora hasta los 8 días que dura el barrido.
 */
const STORY_EXPIRED_AFTER_HOURS = 48;

/**
 * Presupuesto de la corrida. La ruta tiene `maxDuration = 120`: se deja de
 * empezar piezas a los 90 s y lo que queda se informa como `deferred` para que
 * la próxima corrida (la siguiente hora de la franja) lo retome.
 */
const TIME_BUDGET_MS = 90_000;

async function requestInsights(
  mediaId: string,
  metrics: string[],
  token: string,
  apiBase: string = GRAPH,
): Promise<InsightsAttempt> {
  const response = await fetch(
    `${apiBase}/${mediaId}/insights?metric=${encodeURIComponent(metrics.join(","))}&access_token=${encodeURIComponent(token)}`,
  );
  const payload = (await response.json().catch(() => null)) as
    | (GraphError & { data?: Array<{ name: string; values?: Array<{ value?: number }> }> })
    | null;

  if (!response.ok || !payload || payload.error) {
    return {
      ok: false,
      code: payload?.error?.code ?? null,
      subcode: payload?.error?.error_subcode ?? null,
      message: payload?.error?.message ?? `HTTP ${response.status}`,
    };
  }

  const values = new Map<string, number>();
  for (const entry of payload.data ?? []) {
    const value = entry.values?.[0]?.value;
    if (typeof value === "number" && Number.isFinite(value)) values.set(entry.name, value);
  }
  const { error: _drop, ...raw } = payload;
  void _drop;
  return { ok: true, data: { values, raw } };
}

async function fetchMediaProductType(
  mediaId: string,
  token: string,
  apiBase: string = GRAPH,
): Promise<{ mediaType: string | null; productType: string | null }> {
  const response = await fetch(
    `${apiBase}/${mediaId}?fields=media_type,media_product_type&access_token=${encodeURIComponent(token)}`,
  );
  if (!response.ok) return { mediaType: null, productType: null };
  const payload = (await response.json().catch(() => null)) as
    | { media_type?: string; media_product_type?: string }
    | null;
  return {
    mediaType: payload?.media_type ?? null,
    productType: payload?.media_product_type ?? null,
  };
}

/**
 * Resuelve el set real de métricas para un tipo de media.
 *
 * `supported` arranca vacío por corrida: la primera pieza de cada tipo paga el
 * sondeo (una petición por métrica), las siguientes heredan el set del cache.
 *
 * `unreachable` significa que la Graph API no conoce el media_id (historia
 * expirada, borrada o id inválido): no hay nada que leer y la fila queda con
 * NULLs y el motivo escrito, nunca con ceros.
 */
async function resolveSupported(
  mediaId: string,
  productType: string,
  token: string,
  cache: Map<string, { supported: string[]; rejected: string[] }>,
  apiBase: string = GRAPH,
): Promise<{ supported: string[]; rejected: string[]; unreachable: string | null }> {
  const cached = cache.get(productType);
  if (cached) return { ...cached, unreachable: null };

  const candidate = [...CORE_METRICS, ...(CANDIDATE_METRICS[productType] ?? CANDIDATE_METRICS.FEED!)];
  const batch = await requestInsights(mediaId, candidate, token, apiBase);
  if (batch.ok) {
    const resolved = { supported: candidate, rejected: [] as string[] };
    cache.set(productType, resolved);
    return { ...resolved, unreachable: null };
  }
  if (batch.code !== null && FATAL_CODES.has(batch.code)) {
    throw new Error(`INSTAGRAM_API: ${batch.message}`);
  }
  if (batch.subcode === UNREACHABLE_SUBCODE) {
    return { supported: [], rejected: candidate, unreachable: batch.message };
  }

  // La API rechaza el lote entero por una métrica no soportada: se sondea una
  // por una y se guarda lo que sí existe para este tipo.
  const supported: string[] = [];
  const rejected: string[] = [];
  for (const metric of candidate) {
    const single = await requestInsights(mediaId, [metric], token, apiBase);
    if (single.ok) supported.push(metric);
    else if (single.code !== null && FATAL_CODES.has(single.code)) {
      throw new Error(`INSTAGRAM_API: ${single.message}`);
    } else if (single.subcode === UNREACHABLE_SUBCODE) {
      return { supported: [], rejected: candidate, unreachable: single.message };
    } else if (single.code === null) {
      // Fallo de red o 5xx: no es "no soportada". Se aborta para que la próxima
      // corrida del cron lo reintente en vez de dejar una fila vacía.
      throw new Error(`INSTAGRAM_API: ${single.message}`);
    } else rejected.push(metric);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const resolved = { supported, rejected };
  cache.set(productType, resolved);
  return { ...resolved, unreachable: null };
}

function firstVideoUrl(mediaUrls: unknown): string | null {
  if (!Array.isArray(mediaUrls)) return null;
  for (const entry of mediaUrls) {
    if (entry && typeof entry === "object") {
      const { url, type } = entry as { url?: unknown; type?: unknown };
      if (typeof url === "string" && (type === "video" || url.endsWith(".mp4"))) return url;
    }
  }
  return null;
}

export async function collectIgDue(orgId: string | null = null) {
  const db = sql();
  const captured: Array<{ series: string; window: number; ok: boolean }> = [];
  /** Historias que pasaron de 48 h sin lectura: no hay nodo que consultar. */
  const expired: Array<{ series: string; ageHours: number }> = [];
  let deferred = 0;
  const startedAt = Date.now();
  const capabilityCache = new Map<string, { supported: string[]; rejected: string[] }>();
  try {
    // Las piezas más viejas primero: son las que están por cruzar la ventana
    // siguiente (o por expirar, si son historias) y las que el presupuesto de
    // tiempo debe alcanzar antes de que la corrida horaria se corte.
    const posts = await db<
      Array<{
        id: string;
        canonical_org_id: string;
        series: string;
        kind: string;
        media_id: string;
        published_at: string;
        media_urls: unknown;
      }>
    >`
      select id, canonical_org_id, series, kind, media_id, published_at, media_urls
      from content_publications
      where (${orgId}::text is null or canonical_org_id = ${orgId})
        and status = 'published'
        and media_id is not null
        and published_at > now() - interval '8 days'
      order by published_at asc
    `;
    if (!posts.length) return { checked: 0, captured: 0, expired: [], deferred: 0 };
    const tokens = new Map<string, { token: string; apiBase: string }>();

    for (const [index, post] of posts.entries()) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        // Lo que falta se retoma en la siguiente hora de la franja; no se
        // inventa un resultado para estas piezas.
        deferred = posts.length - index;
        break;
      }

      const orgKey = String(post.canonical_org_id || 'pandoras').toLowerCase();
      let creds = tokens.get(orgKey);
      if (!creds) {
        let resolved;
        try {
          resolved = await resolveInstagramPublisherCredentials(orgKey);
        } catch (error) {
          console.warn(
            `[ig-metrics] No se pudieron resolver credenciales de Instagram para ${orgKey}:`,
            error instanceof Error ? error.message : error,
          );
          resolved = null;
        }
        if (!resolved) {
          console.warn(`[ig-metrics] Sin credenciales de Instagram para ${orgKey}; se omite ${post.series}.`);
          continue;
        }
        creds = {
          token: resolved.token,
          apiBase: (resolved.apiBase || GRAPH).replace(/\/$/, ""),
        };
        tokens.set(orgKey, creds);
      }
      const token = creds.token;
      const apiBase = creds.apiBase;

      const ageHours = (Date.now() - new Date(post.published_at).getTime()) / 3_600_000;

      // Historia sin lectura y fuera de la vida del nodo: no se insiste.
      if (post.kind === "story" && ageHours > STORY_EXPIRED_AFTER_HOURS) {
        const unread = await db`
          select 1 from content_metrics where publication_id = ${post.id} limit 1
        `;
        if (!unread.length) {
          expired.push({ series: post.series, ageHours: Math.round(ageHours) });
          continue;
        }
      }

      const dueWindows: number[] = [];
      for (const window of [24, 72, 168]) {
        if (ageHours < window) continue;
        const exists = await db`select 1 from content_metrics where publication_id = ${post.id} and window_hours = ${window}`;
        if (!exists.length) dueWindows.push(window);
      }
      if (!dueWindows.length) continue;

      const { mediaType, productType } = await fetchMediaProductType(post.media_id, token, apiBase);

      // El tipo manda el set de métricas. Primero la API; si el nodo ya no
      // existe (historias pasadas 24 h) se usa lo que sí sabemos: cómo lo
      // publicamos. `kind` es nuestro registro, no una adivinanza.
      const kindType = KIND_TO_PRODUCT[post.kind] ?? null;
      const type = productType ?? kindType ?? "FEED";
      const typeSource = productType ? "graph_api" : kindType ? "content_publications.kind" : "unknown";

      // Duración real del MP4 publicado: es el denominador de la retención. Se
      // mide una vez por pieza y se reutiliza en las tres ventanas.
      let durationMs: number | null = null;
      const isVideo = mediaType === "VIDEO" || (mediaType === null && type === "REELS");
      if (isVideo) {
        const videoUrl = firstVideoUrl(post.media_urls);
        if (videoUrl) durationMs = await probeMp4DurationMs(videoUrl);
      }

      for (const window of dueWindows) {
        const resolved = await resolveSupported(post.media_id, type, token, capabilityCache, apiBase);

        let values = new Map<string, number>();
        let raw: unknown = null;
        if (resolved.supported.length) {
          const result = await requestInsights(post.media_id, resolved.supported, token, apiBase);
          if (!result.ok) {
            if (result.code !== null && FATAL_CODES.has(result.code)) {
              throw new Error(`INSTAGRAM_API: ${result.message}`);
            }
            captured.push({ series: post.series, window, ok: false });
            continue;
          }
          values = result.data.values;
          raw = result.data.raw;
        }

        const int = (name: string) => {
          const value = values.get(name);
          return value === undefined ? null : Math.round(value);
        };

        const avgWatchMs = values.has("ig_reels_avg_watch_time")
          ? Math.round(values.get("ig_reels_avg_watch_time")!)
          : null;
        const retentionPct =
          avgWatchMs !== null && durationMs !== null && durationMs > 0
            ? Math.round((avgWatchMs / durationMs) * 10_000) / 100
            : null;

        const metricGaps = {
          product_type: type,
          type_source: typeSource,
          media_type: mediaType,
          requested: [...CORE_METRICS, ...(CANDIDATE_METRICS[type] ?? CANDIDATE_METRICS.FEED!)],
          unsupported: resolved.rejected,
          ...(resolved.unreachable
            ? { reason: `media no accesible en la Graph API: ${resolved.unreachable}` }
            : {}),
          retention: retentionPct === null ? "UNKNOWN" : "MEASURED",
          ...(retentionPct === null
            ? {
                retention_reason:
                  avgWatchMs === null
                    ? "ig_reels_avg_watch_time no disponible para este tipo de media"
                    : "duración del MP4 desconocida (probe mvhd sin dato)",
              }
            : {}),
        };

        await db`
          insert into content_metrics
            (publication_id, window_hours, reach, saves, shares, comments,
             profile_visits, follows, views, likes, replies, navigation,
             reels_skip_rate, avg_watch_time_ms, video_view_total_time_ms,
             duration_ms, retention_pct, metric_gaps, raw)
          values (${post.id}, ${window}, ${int("reach")}, ${int("saved")}, ${int("shares")},
                  ${int("comments")}, ${int("profile_visits")}, ${int("follows")},
                  ${int("views")}, ${int("likes")}, ${int("replies")}, ${int("navigation")},
                  ${values.get("reels_skip_rate") ?? null},
                  ${avgWatchMs},
                  ${int("ig_reels_video_view_total_time")},
                  ${durationMs}, ${retentionPct},
                  ${db.json(metricGaps as never)}, ${raw === null ? null : db.json(raw as never)})
          on conflict (publication_id, window_hours) do nothing
        `;
        captured.push({ series: post.series, window, ok: true });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    return {
      checked: posts.length,
      captured: captured.length,
      // Piezas que no se procesaron por presupuesto de tiempo: la siguiente
      // corrida de la franja las retoma. No es un fallo, es trabajo pendiente.
      deferred,
      // Historias fuera de la vida del nodo: no hay lectura posible.
      expired: expired.length,
      expiredDetail: expired,
      detail: captured,
    };
  } finally {
    await db.end({ timeout: 5 });
  }
}
