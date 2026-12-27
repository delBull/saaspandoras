import postgres from 'postgres';

/**
 * 📊 Embudo de marketing (Instagram DM → landing → lectura → CTA → captura)
 *
 * Tabla aditiva `marketing_funnel_events`: eventos anónimos por sesión, sin PII.
 * Sirve para medir si el DM se abrió, hasta dónde se leyó la landing, qué CTA
 * se pulsó y si terminó en captura/lead. Se usa para S'Narai y Pandora's.
 *
 * Costo: un INSERT por evento del cliente y consultas agregadas (GROUP BY) en
 * el tablero. Sin LLM ni APIs externas.
 */

export type FunnelEventName =
  | 'dm_sent'
  | 'page_view'
  | 'scroll_25'
  | 'scroll_50'
  | 'scroll_75'
  | 'scroll_100'
  | 'dwell_10'
  | 'dwell_30'
  | 'dwell_60'
  | 'dwell_120'
  | 'exit'
  | 'cta_click'
  | 'pdf_click'
  | 'whatsapp_click'
  | 'form_start'
  | 'form_submit';

export interface FunnelEventInput {
  org: string;
  sessionId: string;
  event: FunnelEventName;
  channel?: string | null;
  path?: string | null;
  deliverableCode?: string | null;
  keyword?: string | null;
  externalId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  durationMs?: number | null;
  scrollPct?: number | null;
  metadata?: Record<string, unknown>;
}

type Sql = ReturnType<typeof postgres>;
let client: Sql | null = null;
function sql(): Sql {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error('NOT_CONFIGURED: falta DATABASE_URL');
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    client = postgres(url, {
      ssl: isLocal ? false : 'require',
      max: 2,
      idle_timeout: 20,
      onnotice: () => undefined,
    });
  }
  return client;
}

let ready: Promise<void> | null = null;
export async function ensureFunnelSchema(): Promise<void> {
  if (!ready) {
    ready = (async (): Promise<void> => {
      const db = sql();
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('hermes_marketing_funnel_schema_v1'))`;
        await tx`
          create table if not exists marketing_funnel_events (
            id               bigserial primary key,
            canonical_org_id text not null,
            session_id       text not null,
            channel          text not null default 'direct',
            event            text not null,
            path             text,
            deliverable_code text,
            keyword          text,
            external_id      text,
            utm_source       text,
            utm_medium       text,
            utm_campaign     text,
            utm_content      text,
            utm_term         text,
            duration_ms      integer,
            scroll_pct       integer,
            metadata         jsonb not null default '{}'::jsonb,
            created_at       timestamptz not null default now()
          )
        `;
        await tx`
          create index if not exists marketing_funnel_events_org_created_idx
          on marketing_funnel_events (canonical_org_id, created_at desc)
        `;
        await tx`
          create index if not exists marketing_funnel_events_session_idx
          on marketing_funnel_events (session_id)
        `;
        await tx`
          create index if not exists marketing_funnel_events_org_event_idx
          on marketing_funnel_events (canonical_org_id, event, created_at desc)
        `;
        await tx`
          create index if not exists marketing_funnel_events_org_deliverable_idx
          on marketing_funnel_events (canonical_org_id, deliverable_code, event)
        `;
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

function clean(value: unknown, max: number): string | null {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
}

export function normalizeFunnelOrg(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^org_/, '')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 60);
}

/**
 * Normaliza la keyword igual que el webhook de Instagram (`AÑO` → `ANO`).
 * Sin esto, el `dm_sent` (keyword normalizada) y la landing (keyword de
 * configuración con acento) caían en filas distintas del embudo.
 */
export function normalizeFunnelKeyword(value: unknown): string | null {
  const text = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .slice(0, 64);
  return text || null;
}

const knownOrgCache = new Map<string, { ok: boolean; at: number }>();
/** El endpoint público sólo acepta organizaciones reales (caché 5 min). */
export async function isKnownFunnelOrg(rawOrg: string): Promise<boolean> {
  const org = normalizeFunnelOrg(rawOrg);
  if (!org) return false;
  const cached = knownOrgCache.get(org);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.ok;
  try {
    const [row] = await sql()<Array<{ id: number }>>`
      select id from projects where slug = ${org} limit 1
    `;
    const ok = Boolean(row);
    knownOrgCache.set(org, { ok, at: Date.now() });
    return ok;
  } catch {
    // Un fallo de DB no autoriza orgs inventadas; se rechaza el evento.
    return false;
  }
}

export async function recordFunnelEvent(input: FunnelEventInput): Promise<void> {
  const org = normalizeFunnelOrg(input.org);
  if (!org) throw new Error('VALIDATION_ERROR: organización inválida');
  await ensureFunnelSchema();
  const db = sql();
  const metadata =
    input.metadata && typeof input.metadata === 'object' && !Array.isArray(input.metadata)
      ? JSON.stringify(input.metadata).slice(0, 2000)
      : '{}';
  await db`
    insert into marketing_funnel_events
      (canonical_org_id, session_id, channel, event, path, deliverable_code, keyword,
       external_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
       duration_ms, scroll_pct, metadata)
    values
      (${org},
       ${clean(input.sessionId, 80) || 'anonymous'},
       ${clean(input.channel, 32) || 'direct'},
       ${input.event},
       ${clean(input.path, 240)},
       ${clean(input.deliverableCode, 32)},
       ${normalizeFunnelKeyword(input.keyword)},
       ${clean(input.externalId, 160)},
       ${clean(input.utmSource, 120)},
       ${clean(input.utmMedium, 120)},
       ${clean(input.utmCampaign, 120)},
       ${clean(input.utmContent, 160)},
       ${clean(input.utmTerm, 120)},
       ${typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
         ? Math.max(0, Math.min(86_400_000, Math.round(input.durationMs)))
         : null},
       ${typeof input.scrollPct === 'number' && Number.isFinite(input.scrollPct)
         ? Math.max(0, Math.min(100, Math.round(input.scrollPct)))
         : null},
       ${metadata}::jsonb)
  `;
}

/**
 * Añade parámetros de seguimiento a una URL sin perder los existentes.
 * Exportada para pruebas y reutilizada por el webhook de Instagram.
 */
export function buildTrackedUrl(
  rawUrl: string,
  params: Record<string, string | null | undefined>,
): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    for (const [key, value] of Object.entries(params)) {
      if (value === null || value === undefined || value === '') continue;
      url.searchParams.set(key, String(value).slice(0, 160));
    }
    return url.toString();
  } catch {
    return null;
  }
}

export interface FunnelReportRow {
  org: string;
  deliverableCode: string;
  keyword: string;
  dmSent: number;
  landingSessions: number;
  engagedSessions: number;
  stayed30Sessions: number;
  pdfSessions: number;
  ctaSessions: number;
  formSessions: number;
  avgDwellMs: number | null;
  avgMaxScroll: number | null;
}

export interface ExternalLandingRow {
  vertical: string;
  views: number;
  submits: number;
}

export interface FunnelChannelRow {
  channel: string;
  dmSent: number;
  landingSessions: number;
  formSessions: number;
}

export async function collectFunnelReport(options: {
  org?: string | null;
  sinceDays?: number;
} = {}): Promise<{
  rows: FunnelReportRow[];
  externalLandings: ExternalLandingRow[];
  channels: FunnelChannelRow[];
}> {
  await ensureFunnelSchema();
  const db = sql();
  const org = options.org ? normalizeFunnelOrg(options.org) : null;
  const days = Math.min(180, Math.max(1, Math.floor(options.sinceDays ?? 30)));
  const since = new Date(Date.now() - days * 86_400_000);

  const rows = await db<Array<{
    org: string;
    deliverable_code: string | null;
    keyword: string | null;
    dm_sent: number;
    landing_sessions: number;
    engaged_sessions: number;
    stayed_sessions: number;
    pdf_sessions: number;
    cta_sessions: number;
    form_sessions: number;
    avg_dwell_ms: number | null;
    avg_max_scroll: number | null;
  }>>`
    with filtered as (
      select *
        from marketing_funnel_events
       where created_at >= ${since}
         and (${org}::text is null or canonical_org_id = ${org})
    ),
    session_stats as (
      select canonical_org_id,
             deliverable_code,
             keyword,
             session_id,
             max(duration_ms) as max_dwell,
             max(scroll_pct) as max_scroll,
             bool_or(event in ('scroll_50','scroll_75','scroll_100')) as engaged,
             bool_or(
               event in ('dwell_30','dwell_60','dwell_120')
               or (event = 'exit' and coalesce(duration_ms, 0) >= 30000)
             ) as stayed
        from filtered
       where event in ('page_view','scroll_25','scroll_50','scroll_75','scroll_100',
                       'dwell_10','dwell_30','dwell_60','dwell_120','exit',
                       'pdf_click','cta_click','whatsapp_click','form_start','form_submit')
       group by 1,2,3,4
    ),
    landing as (
      select canonical_org_id,
             deliverable_code,
             keyword,
             count(*) filter (where exists (
               select 1 from filtered f
                where f.session_id = s.session_id and f.event = 'page_view'
             ))::int as landing_sessions,
             count(*) filter (where engaged)::int as engaged_sessions,
             count(*) filter (where stayed)::int as stayed_sessions,
             avg(max_dwell) filter (where max_dwell is not null)::int as avg_dwell_ms,
             avg(max_scroll) filter (where max_scroll is not null)::int as avg_max_scroll,
             count(*) filter (where exists (
               select 1 from filtered f
                where f.session_id = s.session_id and f.event = 'pdf_click'
             ))::int as pdf_sessions,
             count(*) filter (where exists (
               select 1 from filtered f
                where f.session_id = s.session_id and f.event in ('cta_click','whatsapp_click')
             ))::int as cta_sessions,
             count(*) filter (where exists (
               select 1 from filtered f
                where f.session_id = s.session_id and f.event = 'form_submit'
             ))::int as form_sessions
        from session_stats s
       group by 1,2,3
    ),
    dms as (
      select canonical_org_id,
             deliverable_code,
             keyword,
             count(*)::int as dm_sent
        from filtered
       where event = 'dm_sent'
       group by 1,2,3
    ),
    keys as (
      select canonical_org_id, deliverable_code, keyword from landing
      union
      select canonical_org_id, deliverable_code, keyword from dms
    )
    select k.canonical_org_id as org,
           coalesce(k.deliverable_code, '—') as deliverable_code,
           coalesce(k.keyword, '') as keyword,
           coalesce(d.dm_sent, 0)::int as dm_sent,
           coalesce(l.landing_sessions, 0)::int as landing_sessions,
           coalesce(l.engaged_sessions, 0)::int as engaged_sessions,
           coalesce(l.stayed_sessions, 0)::int as stayed_sessions,
           coalesce(l.pdf_sessions, 0)::int as pdf_sessions,
           coalesce(l.cta_sessions, 0)::int as cta_sessions,
           coalesce(l.form_sessions, 0)::int as form_sessions,
           l.avg_dwell_ms,
           l.avg_max_scroll
      from keys k
      left join dms d
        on d.canonical_org_id = k.canonical_org_id
       and d.deliverable_code is not distinct from k.deliverable_code
       and d.keyword is not distinct from k.keyword
      left join landing l
        on l.canonical_org_id = k.canonical_org_id
       and l.deliverable_code is not distinct from k.deliverable_code
       and l.keyword is not distinct from k.keyword
     order by 1, 2, 3
  `;

  const channelRows = await db<Array<{
    channel: string;
    dm_sent: number;
    landing_sessions: number;
    form_sessions: number;
  }>>`
    select coalesce(nullif(channel, ''), 'direct') as channel,
           count(*) filter (where event = 'dm_sent')::int as dm_sent,
           count(distinct session_id) filter (where event = 'page_view')::int as landing_sessions,
           count(distinct session_id) filter (where event = 'form_submit')::int as form_sessions
      from marketing_funnel_events
     where created_at >= ${since}
       and (${org}::text is null or canonical_org_id = ${org})
     group by 1
     order by 1
  `;

  let externalLandings: ExternalLandingRow[] = [];
  try {
    const [reg] = await db<Array<{ table_name: string | null }>>`
      select to_regclass('public.landing_events')::text as table_name
    `;
    if (reg?.table_name) {
      const ext = await db<Array<{ vertical: string; views: number; submits: number }>>`
        select vertical,
               count(*) filter (where event = 'landing_view')::int as views,
               count(*) filter (where event = 'lead_submit')::int as submits
          from landing_events
         where created_at >= ${since}
         group by 1
         order by 1
      `;
      externalLandings = ext.map((row) => ({
        vertical: String(row.vertical),
        views: Number(row.views),
        submits: Number(row.submits),
      }));
    }
  } catch (error) {
    console.warn('[funnel] landing_events no disponible:', error instanceof Error ? error.message : error);
  }

  return {
    rows: rows.map((row) => ({
      org: String(row.org),
      deliverableCode: String(row.deliverable_code ?? '—'),
      keyword: String(row.keyword ?? ''),
      dmSent: Number(row.dm_sent),
      landingSessions: Number(row.landing_sessions),
      engagedSessions: Number(row.engaged_sessions),
      stayed30Sessions: Number(row.stayed_sessions),
      pdfSessions: Number(row.pdf_sessions),
      ctaSessions: Number(row.cta_sessions),
      formSessions: Number(row.form_sessions),
      avgDwellMs: row.avg_dwell_ms === null ? null : Number(row.avg_dwell_ms),
      avgMaxScroll: row.avg_max_scroll === null ? null : Number(row.avg_max_scroll),
    })),
    externalLandings,
    channels: channelRows.map((row) => ({
      channel: String(row.channel),
      dmSent: Number(row.dm_sent),
      landingSessions: Number(row.landing_sessions),
      formSessions: Number(row.form_sessions),
    })),
  };
}
