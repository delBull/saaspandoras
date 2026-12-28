import { criteriaFor, renderDraftTemplate } from './engagement-criteria';
import { escapeHtml, notifyTenant, sql } from './launches';

/**
 * 🗣️ Cola de engagement: comentarios preparados en el portal, publicados a mano.
 *
 * El sistema **no publica en ninguna red**. No hay API de comentarios: LinkedIn,
 * Hacker News y X no ofrecen una vía estable para escribir como una persona y
 * automatizarlo se sale de sus términos. Lo que sí se automatiza es el trabajo
 * previo — recordar el hilo, proponer el texto con el criterio de la
 * organización y dejar registro de qué se publicó y dónde.
 *
 * Invariantes:
 *  - Todo cuelga de `canonical_org_id`. El valor lo resuelve el servidor desde el
 *    contexto del portal del tenant
 *    (`app/portal/[organizationSlug]/engagement/actions.ts`); nunca llega en el
 *    cuerpo de la petición. Un id de otro tenant no lee ni escribe nada aquí.
 *  - `engagement_targets.status` y `engagement_drafts.status` sólo cambian por
 *    acción humana (`markPosted`, `skipTarget`) o al proponer un borrador
 *    (`draftComment`).
 *  - `draftComment` es idempotente: si el candidato ya tiene un borrador vivo
 *    (`draft`/`edited`) devuelve ese, no crea otro. Dos clics no son dos textos.
 *  - `posted` es terminal: un borrador publicado no se reescribe ni se re-publica
 *    (`markPosted` exige `status in ('draft','edited')`).
 *  - Un fallo de escritura se propaga; no se convierte en `0` ni en lista vacía.
 *
 * El esquema lo crean tanto la migración `drizzle/0141_engagement_queue.sql` como
 * `ensureEngagementSchema()` con las mismas definiciones. `create table if not
 * exists` no reconcilia columnas: si cambias una, cambia la otra.
 *
 * La semilla de Hacker News vive **sólo** en la migración. Este módulo no siembra
 * filas en runtime: una cola vacía se muestra vacía, no se rellena sola.
 */

export const ENGAGEMENT_PLATFORMS = ['linkedin', 'hn', 'x'] as const;
export type EngagementPlatform = (typeof ENGAGEMENT_PLATFORMS)[number];

export const ENGAGEMENT_PLATFORM_LABELS: Record<EngagementPlatform, string> = {
  linkedin: 'LinkedIn',
  hn: 'Hacker News',
  x: 'X',
};

export const ENGAGEMENT_TARGET_STATUSES = ['new', 'drafted', 'posted', 'skipped'] as const;
export type EngagementTargetStatus = (typeof ENGAGEMENT_TARGET_STATUSES)[number];

export const ENGAGEMENT_DRAFT_STATUSES = ['draft', 'edited', 'posted', 'discarded'] as const;
export type EngagementDraftStatus = (typeof ENGAGEMENT_DRAFT_STATUSES)[number];

/** Candidato de la cola, ya unido a su borrador vivo (si lo tiene). */
export type EngagementWatchlistEntry = {
  id: string;
  canonical_org_id: string;
  kind: 'account' | 'search';
  name: string;
  segment: string | null;
  company: string | null;
  role: string | null;
  profile_url: string | null;
  search_url: string | null;
  topics: string | null;
  priority: 'alta' | 'media' | 'baja';
  status: 'active' | 'paused';
  last_checked_at: string | null;
  last_comment_url: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EngagementTargetRow = {
  id: string;
  canonical_org_id: string;
  platform: EngagementPlatform;
  url: string | null;
  author: string | null;
  topic: string | null;
  context: string | null;
  promise_keyword: string | null;
  status: EngagementTargetStatus;
  posted_url: string | null;
  skip_reason: string | null;
  created_by: string | null;
  /** `timestamptz` llega como `Date`: se pide `::text` para tipar la verdad. */
  created_at: string;
  updated_at: string;
  draft_id: string | null;
  draft_text: string | null;
  draft_status: EngagementDraftStatus | null;
};

const SCHEMA_STATEMENTS = [
  `create table if not exists engagement_targets (
     id               uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     platform         text not null check (platform in ('linkedin','hn','x')),
     url              text,
     author           text,
     topic            text,
     context          text,
     promise_keyword  text,
     status           text not null default 'new'
                      check (status in ('new','drafted','posted','skipped')),
     posted_url       text,
     skip_reason      text,
     created_by       text,
     created_at       timestamptz not null default now(),
     updated_at       timestamptz not null default now())`,
  `create index if not exists engagement_targets_org_status_idx
     on engagement_targets (canonical_org_id, status, created_at desc)`,
  // Mismo índice parcial que la migración: idempotencia de la semilla sin
  // impedir que una persona cree dos candidatos con el mismo tema.
  `create unique index if not exists engagement_targets_hn_seed_idx
     on engagement_targets (canonical_org_id, platform, topic)
     where created_by = 'seed:hn'`,
  `create table if not exists engagement_drafts (
     id         uuid primary key default gen_random_uuid(),
     target_id  uuid not null references engagement_targets(id) on delete cascade,
     text       text not null,
     status     text not null default 'draft'
                check (status in ('draft','edited','posted','discarded')),
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now())`,
  `create index if not exists engagement_drafts_target_idx
     on engagement_drafts (target_id, created_at desc)`,
  // Un solo borrador vivo por candidato: dos clics simultáneos no pueden dejar
  // dos textos propuestos. `posted` y `discarded` salen del índice, así que la
  // fila histórica no estorba.
  `create unique index if not exists engagement_drafts_live_idx
     on engagement_drafts (target_id)
     where status in ('draft','edited')`,
  `create table if not exists engagement_notice_log (
     id               uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     notice_kind      text not null default 'daily',
     notice_date      date not null,
     status           text not null default 'claimed'
                      check (status in ('claimed','sent','failed')),
     attempts         integer not null default 1,
     delivered        integer,
     payload          jsonb not null default '{}'::jsonb,
     error            text,
     created_at       timestamptz not null default now(),
     updated_at       timestamptz not null default now(),
     unique (canonical_org_id, notice_kind, notice_date))`,
  `create table if not exists engagement_watchlist (
     id               uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     kind             text not null default 'account' check (kind in ('account','search')),
     name             text not null,
     segment          text,
     company          text,
     role             text,
     profile_url      text,
     search_url       text,
     topics           text,
     priority         text not null default 'media' check (priority in ('alta','media','baja')),
     status           text not null default 'active' check (status in ('active','paused')),
     last_checked_at  timestamptz,
     last_comment_url text,
     notes            text,
     created_by       text,
     created_at       timestamptz not null default now(),
     updated_at       timestamptz not null default now(),
     unique (canonical_org_id, kind, name))`,
  `create index if not exists engagement_watchlist_org_status_idx
     on engagement_watchlist (canonical_org_id, status, priority, created_at)`,
];

let ready: Promise<void> | null = null;

/** Crea el esquema aditivo una vez por proceso. Idempotente. */
export async function ensureEngagementSchema(): Promise<void> {
  if (!ready) {
    const db = sql();
    ready = (async () => {
      for (const statement of SCHEMA_STATEMENTS) await db.unsafe(statement);
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export type CreateTargetInput = {
  platform: EngagementPlatform;
  url?: string | null;
  author?: string | null;
  topic?: string | null;
  context?: string | null;
};

const clean = (value: string | null | undefined, max = 4000): string | null => {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
};

/**
 * Alta de un candidato. Sin `on conflict`: dos candidatos con el mismo tema son
 * legítimos (dos hilos distintos del mismo asunto). El índice único parcial sólo
 * cubre las filas de la semilla.
 */
export async function createTarget(
  orgId: string,
  input: CreateTargetInput,
  createdBy: string | null,
): Promise<{ id: string }> {
  await ensureEngagementSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    insert into engagement_targets
      (canonical_org_id, platform, url, author, topic, context, created_by)
    values (
      ${orgId}, ${input.platform}, ${clean(input.url)},
      ${clean(input.author, 200)}, ${clean(input.topic, 300)}, ${clean(input.context)},
      ${clean(createdBy, 200)}
    )
    returning id
  `;
  return rows[0]!;
}

/**
 * Cola abierta de la organización: `new` y `drafted`, lo más viejo primero (un
 * candidato olvidado envejece mal). Un `posted` o `skipped` no se lista.
 */
export async function listQueue(orgId: string, limit = 100): Promise<EngagementTargetRow[]> {
  await ensureEngagementSchema();
  const db = sql();
  return db<EngagementTargetRow[]>`
    select t.id,
           t.canonical_org_id,
           t.platform,
           t.url,
           t.author,
           t.topic,
           t.context,
           t.promise_keyword,
           t.status,
           t.posted_url,
           t.skip_reason,
           t.created_by,
           t.created_at::text as created_at,
           t.updated_at::text as updated_at,
           d.id     as draft_id,
           d.text   as draft_text,
           d.status as draft_status
    from engagement_targets t
    left join lateral (
      select d.id, d.text, d.status
      from engagement_drafts d
      where d.target_id = t.id and d.status <> 'discarded'
      order by d.created_at desc
      limit 1
    ) d on true
    where t.canonical_org_id = ${orgId}
      and t.status in ('new','drafted')
    order by case t.status when 'new' then 0 else 1 end, t.created_at asc, t.id asc
    limit ${limit}
  `;
}

/** Un candidato concreto de la organización, con su borrador vivo. */
async function getTarget(orgId: string, targetId: string): Promise<EngagementTargetRow | null> {
  await ensureEngagementSchema();
  const db = sql();
  const rows = await db<EngagementTargetRow[]>`
    select t.id,
           t.canonical_org_id,
           t.platform,
           t.url,
           t.author,
           t.topic,
           t.context,
           t.promise_keyword,
           t.status,
           t.posted_url,
           t.skip_reason,
           t.created_by,
           t.created_at::text as created_at,
           t.updated_at::text as updated_at,
           d.id     as draft_id,
           d.text   as draft_text,
           d.status as draft_status
    from engagement_targets t
    left join lateral (
      select d.id, d.text, d.status
      from engagement_drafts d
      where d.target_id = t.id and d.status <> 'discarded'
      order by d.created_at desc
      limit 1
    ) d on true
    where t.canonical_org_id = ${orgId}
      and t.id = ${targetId}::uuid
    limit 1
  `;
  return rows[0] ?? null;
}

export type DraftResult =
  | { ok: true; draftId: string; text: string; created: boolean }
  | { ok: false; error: string };

/**
 * Propone un comentario con la plantilla del tenant y lo guarda en
 * `engagement_drafts`.
 *
 * Idempotente: si el candidato ya tiene un borrador `draft`/`edited`, devuelve
 * ese (`created: false`) en lugar de escribir otro. El texto sale de
 * `criteriaFor(orgId)` (configuración), con los datos del candidato dentro y las
 * marcas `[…]` intactas para que la persona ponga el dato propio.
 */
export async function draftComment(orgId: string, targetId: string): Promise<DraftResult> {
  const target = await getTarget(orgId, targetId);
  if (!target) return { ok: false, error: 'El candidato no existe en esta organización.' };
  if (target.status === 'posted') {
    return { ok: false, error: 'Ese candidato ya está publicado: no se propone otro borrador.' };
  }
  if (target.status === 'skipped') {
    return { ok: false, error: 'Ese candidato está saltado: no se propone borrador.' };
  }

  if (target.draft_id && target.draft_text !== null) {
    return { ok: true, draftId: target.draft_id, text: target.draft_text, created: false };
  }

  const criteria = criteriaFor(orgId);
  const text = renderDraftTemplate(criteria, {
    topic: target.topic,
    author: target.author,
    platform: ENGAGEMENT_PLATFORM_LABELS[target.platform] ?? target.platform,
    url: target.url,
    context: target.context,
  });

  if (!text.trim()) {
    return {
      ok: false,
      error: 'La plantilla del tenant está vacía: revisa lib/marketing/engagement-criteria.ts.',
    };
  }

  const db = sql();
  const result = await db.begin(async (tx) => {
    // El índice único parcial `engagement_drafts_live_idx` hace que un segundo
    // envío simultáneo no pueda insertar: `do nothing` y se devuelve el que ya
    // existe, en lugar de dos borradores para el mismo hilo.
    const inserted = await tx<{ id: string; text: string }[]>`
      insert into engagement_drafts (target_id, text, status)
      values (${target.id}::uuid, ${text}, 'draft')
      on conflict (target_id) where status in ('draft','edited') do nothing
      returning id, text
    `;

    const row = inserted[0];
    if (!row) {
      const existing = await tx<{ id: string; text: string }[]>`
        select id, text
        from engagement_drafts
        where target_id = ${target.id}::uuid
          and status in ('draft','edited')
        order by created_at desc
        limit 1
      `;
      const current = existing[0];
      return current ? { ...current, created: false } : null;
    }

    await tx`
      update engagement_targets
         set status = case status when 'new' then 'drafted' else status end,
             updated_at = now()
       where id = ${target.id}::uuid
         and canonical_org_id = ${orgId}
    `;
    return { ...row, created: true };
  });

  if (!result) {
    return { ok: false, error: 'No se pudo guardar el borrador: vuelve a intentarlo.' };
  }
  return { ok: true, draftId: result.id, text: result.text, created: result.created };
}

export type DraftMutationResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Edita el texto de un borrador vivo. Un borrador `posted` no se toca: lo que se
 * publicó, se publicó, y el registro no se reescribe.
 */
export async function updateDraft(
  orgId: string,
  draftId: string,
  text: string,
): Promise<DraftMutationResult> {
  await ensureEngagementSchema();
  const body = String(text ?? '').trim();
  if (!body) return { ok: false, error: 'El borrador no puede quedar vacío.' };
  if (body.length > 4000) return { ok: false, error: 'El borrador pasa de 4000 caracteres.' };

  const db = sql();
  const rows = await db<{ id: string }[]>`
    update engagement_drafts d
       set text = ${body},
           status = case d.status when 'draft' then 'edited' else d.status end,
           updated_at = now()
      from engagement_targets t
     where d.id = ${draftId}::uuid
       and d.target_id = t.id
       and t.canonical_org_id = ${orgId}
       and d.status in ('draft','edited')
    returning d.id
  `;
  if (!rows.length) {
    return { ok: false, error: 'El borrador no existe, no es de esta organización o ya se publicó.' };
  }
  return { ok: true };
}

/**
 * `draft → posted` del borrador y `→ posted` del candidato, con la URL real de
 * donde quedó el comentario. Las dos escrituras van en una transacción: un
 * borrador publicado sin candidato publicado (o al revés) deja la cola mintiendo.
 */
export async function markPosted(
  orgId: string,
  draftId: string,
  postedUrl: string,
): Promise<DraftMutationResult & { targetId?: string }> {
  await ensureEngagementSchema();
  const url = String(postedUrl ?? '').trim();
  if (!url) return { ok: false, error: 'Falta la URL donde quedó el comentario.' };
  if (!/^https?:\/\//i.test(url)) return { ok: false, error: 'La URL debe empezar por http(s)://' };

  const db = sql();
  const result = await db.begin(async (tx) => {
    const rows = await tx<{ id: string; target_id: string }[]>`
      update engagement_drafts d
         set status = 'posted', updated_at = now()
        from engagement_targets t
       where d.id = ${draftId}::uuid
         and d.target_id = t.id
         and t.canonical_org_id = ${orgId}
         and d.status in ('draft','edited')
      returning d.id, d.target_id
    `;
    const row = rows[0];
    if (!row) return null;
    await tx`
      update engagement_targets
         set status = 'posted', posted_url = ${url}, updated_at = now()
       where id = ${row.target_id}::uuid
         and canonical_org_id = ${orgId}
    `;
    return row;
  });

  if (!result) {
    return {
      ok: false,
      error: 'El borrador no existe, no es de esta organización o ya estaba publicado.',
    };
  }
  return { ok: true, targetId: result.target_id };
}

/**
 * Salta un candidato con su motivo. El motivo se guarda (`skip_reason`): un
 * «saltado» sin razón no sirve para decidir el día siguiente. Los borradores no
 * publicados de ese candidato pasan a `discarded` en la misma transacción.
 */
export async function skipTarget(
  orgId: string,
  targetId: string,
  motivo: string,
): Promise<DraftMutationResult> {
  await ensureEngagementSchema();
  const reason = String(motivo ?? '').trim();
  if (!reason) return { ok: false, error: 'Escribe por qué se salta: sin motivo no se salta.' };

  const db = sql();
  const result = await db.begin(async (tx) => {
    const rows = await tx<{ id: string }[]>`
      update engagement_targets
         set status = 'skipped', skip_reason = ${reason.slice(0, 500)}, updated_at = now()
       where id = ${targetId}::uuid
         and canonical_org_id = ${orgId}
         and status in ('new','drafted')
      returning id
    `;
    const row = rows[0];
    if (!row) return null;
    await tx`
      update engagement_drafts
         set status = 'discarded', updated_at = now()
       where target_id = ${row.id}::uuid
         and status in ('draft','edited')
    `;
    return row;
  });

  if (!result) {
    return { ok: false, error: 'El candidato no existe en esta organización o ya estaba cerrado.' };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Aviso diario
// ─────────────────────────────────────────────────────────────────────────────

/** Fecha del aviso en la zona del equipo (CDMX), formato `YYYY-MM-DD`. */
export function noticeDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const EXCERPT = 360;
const DRAFT_EXCERPT = 900;

function excerpt(value: string | null, max: number): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Texto del aviso: `parse_mode: HTML` en Telegram, traducido por `notifyTenant`
 * para Discord. Sin enlaces inventados: si el candidato no tiene URL, no hay
 * línea de enlace.
 */
export function buildEngagementNotice(input: {
  orgId: string;
  counts: Record<EngagementPlatform, number>;
  first: EngagementTargetRow | null;
  date: string;
  watchlistDue?: EngagementWatchlistEntry[];
}): string {
  const total = ENGAGEMENT_PLATFORMS.reduce((sum, platform) => sum + input.counts[platform], 0);
  const lines: string[] = [
    '<b>Comentarios de hoy</b>',
    ENGAGEMENT_PLATFORMS.map(
      (platform) => `${ENGAGEMENT_PLATFORM_LABELS[platform]} ${input.counts[platform]}`,
    ).join(' · '),
    `${total} pendiente${total === 1 ? '' : 's'} · el ritmo es dos al día, no diez`,
  ];

  const watchlist = input.watchlistDue ?? [];
  if (watchlist.length) {
    lines.push(
      '',
      `<b>Watchlist LinkedIn · ${watchlist.length} por revisar</b>`,
      'Busca un post reciente que cumpla el criterio y agrégalo a la cola. Si en 10 minutos no hay candidato, se salta.',
    );
    for (const entry of watchlist.slice(0, 6)) {
      const link = entry.profile_url || entry.search_url;
      const label = entry.kind === 'search' ? 'búsqueda' : 'cuenta';
      const who = link
        ? `<a href="${escapeHtml(link)}">${escapeHtml(entry.name)}</a>`
        : escapeHtml(entry.name);
      lines.push(
        `• ${who} · ${label}${entry.segment ? ` · ${escapeHtml(entry.segment)}` : ''}${entry.priority === 'alta' ? ' · prioridad alta' : ''}`,
      );
    }
    if (watchlist.length > 6) lines.push(`… y ${watchlist.length - 6} más en la watchlist del portal.`);
  }

  const first = input.first;
  if (first) {
    lines.push(
      '',
      `<b>Primero de la cola · ${escapeHtml(ENGAGEMENT_PLATFORM_LABELS[first.platform] ?? first.platform)}</b>`,
    );
    if (first.topic) lines.push(escapeHtml(first.topic));
    const context = excerpt(first.context, EXCERPT);
    if (context) lines.push(escapeHtml(context));
    if (first.author) lines.push(`Autor: ${escapeHtml(first.author)}`);

    const draft = excerpt(first.draft_text, DRAFT_EXCERPT);
    lines.push('', '<b>Borrador</b>');
    lines.push(
      draft
        ? `<pre>${escapeHtml(draft)}</pre>`
        : 'Sin borrador todavía: se genera en el portal y se queda ahí hasta que lo edites.',
    );
    if (first.url) lines.push('', `<a href="${escapeHtml(first.url)}">Abrir el hilo</a>`);
  }

  lines.push('', `<code>/portal/${input.orgId}/engagement</code> · ${input.date}`);
  return lines.join('\n');
}

/** Cuentas y búsquedas guardadas de la watchlist LinkedIn (sólo lectura). */
export async function listWatchlist(
  orgId: string,
  options: { includePaused?: boolean } = {},
): Promise<EngagementWatchlistEntry[]> {
  await ensureEngagementSchema();
  const db = sql();
  const includePaused = options.includePaused === true;
  return db<EngagementWatchlistEntry[]>`
    select id, canonical_org_id, kind, name, segment, company, role, profile_url,
           search_url, topics, priority, status, last_checked_at, last_comment_url,
           notes, created_by, created_at::text, updated_at::text
    from engagement_watchlist
    where canonical_org_id = ${orgId}
      and (${includePaused} or status = 'active')
    order by case priority when 'alta' then 0 when 'media' then 1 else 2 end,
             last_checked_at nulls first, created_at
  `;
}

export async function createWatchlistEntry(
  orgId: string,
  input: {
    kind?: 'account' | 'search';
    name: string;
    segment?: string | null;
    company?: string | null;
    role?: string | null;
    profileUrl?: string | null;
    searchUrl?: string | null;
    topics?: string | null;
    priority?: 'alta' | 'media' | 'baja';
    notes?: string | null;
  },
  createdBy: string | null,
): Promise<{ id: string }> {
  await ensureEngagementSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    insert into engagement_watchlist
      (canonical_org_id, kind, name, segment, company, role, profile_url, search_url,
       topics, priority, notes, created_by)
    values
      (${orgId}, ${input.kind ?? 'account'}, ${clean(input.name, 200) ?? input.name},
       ${clean(input.segment, 200)}, ${clean(input.company, 200)}, ${clean(input.role, 200)},
       ${clean(input.profileUrl, 500)}, ${clean(input.searchUrl, 700)},
       ${clean(input.topics, 400)}, ${input.priority ?? 'media'}, ${clean(input.notes, 1000)},
       ${createdBy})
    returning id
  `;
  return rows[0]!;
}

export async function markWatchlistChecked(orgId: string, id: string): Promise<boolean> {
  await ensureEngagementSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    update engagement_watchlist
       set last_checked_at = now(), updated_at = now()
     where id = ${id}::uuid and canonical_org_id = ${orgId}
    returning id
  `;
  return rows.length > 0;
}

/**
 * Reclama el aviso del día. `true` = esta corrida gana; `false` = otra ya avisó
 * hoy.
 *
 * El reclamo se hace **antes** de enviar, no después: el requisito de este aviso
 * es no repetirse, y una marca posterior deja la ventana abierta a que dos ticks
 * simultáneos manden el mismo mensaje. Lo que sí se permite es reintentar un día
 * que quedó en `failed`: eso no duplica, recupera.
 */
async function claimDailyNotice(
  orgId: string,
  date: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  await ensureEngagementSchema();
  const db = sql();
  const rows = await db<{ id: string }[]>`
    insert into engagement_notice_log
      (canonical_org_id, notice_kind, notice_date, status, payload)
    values (${orgId}, 'daily', ${date}::date, 'claimed', ${db.json(payload as never)})
    on conflict (canonical_org_id, notice_kind, notice_date) do update
      set status     = 'claimed',
          attempts   = engagement_notice_log.attempts + 1,
          payload    = excluded.payload,
          error      = null,
          updated_at = now()
      where engagement_notice_log.status = 'failed'
    returning id
  `;
  return rows.length > 0;
}

async function settleNotice(
  orgId: string,
  date: string,
  outcome: { delivered: number } | { error: string },
): Promise<void> {
  const db = sql();
  if ('delivered' in outcome) {
    await db`
      update engagement_notice_log
         set status = 'sent', delivered = ${outcome.delivered}, error = null, updated_at = now()
       where canonical_org_id = ${orgId}
         and notice_kind = 'daily'
         and notice_date = ${date}::date
    `;
    return;
  }
  await db`
    update engagement_notice_log
       set status = 'failed', error = ${outcome.error.slice(0, 500)}, updated_at = now()
     where canonical_org_id = ${orgId}
       and notice_kind = 'daily'
       and notice_date = ${date}::date
  `;
}

export type EngagementDigestRun = {
  dryRun: boolean;
  orgId: string;
  date: string;
  counts: Record<EngagementPlatform, number>;
  pending: number;
  watchlistDue: number;
  /** Candidato que encabeza el aviso. */
  targetId: string | null;
  text: string | null;
  /** Canales que entregaron (0, 1 o 2). */
  delivered: number;
  /**
   * `sent` enviado · `failed` no se entregó (queda reintentable hoy) ·
   * `duplicate` otra corrida ya avisó · `empty` no hay pendientes ·
   * `dry` no se envió ni se marcó.
   */
  status: 'sent' | 'failed' | 'duplicate' | 'empty' | 'dry';
  error?: string;
};

/**
 * Corrida del aviso diario.
 *
 * Un solo mensaje por organización y día: cuántos pendientes hay por plataforma y
 * el primero de la cola con su borrador. No envía nada si la cola está vacía (y
 * no reclama el día: si más tarde entran candidatos, el siguiente tick del mismo
 * día sí avisa).
 */
export async function runEngagementDigest(
  orgId: string,
  options: { dryRun?: boolean; now?: Date } = {},
): Promise<EngagementDigestRun> {
  const dryRun = options.dryRun === true;
  const date = noticeDate(options.now ?? new Date());
  await ensureEngagementSchema();

  const queue = await listQueue(orgId, 500);
  const counts: Record<EngagementPlatform, number> = { linkedin: 0, hn: 0, x: 0 };
  for (const row of queue) {
    if (row.platform in counts) counts[row.platform] += 1;
  }
  const pending = queue.length;
  const first = queue[0] ?? null;
  const watchlist = await listWatchlist(orgId).catch(() => []);
  const dueWatchlist = watchlist.filter((entry) => {
    if (entry.status !== 'active') return false;
    if (!entry.last_checked_at) return true;
    return Date.now() - new Date(entry.last_checked_at).getTime() > 7 * 86_400_000;
  });
  const text = buildEngagementNotice({ orgId, counts, first, date, watchlistDue: dueWatchlist });

  const base = {
    dryRun,
    orgId,
    date,
    counts,
    pending,
    watchlistDue: dueWatchlist.length,
    targetId: first?.id ?? null,
    text,
  };

  if (pending === 0 && dueWatchlist.length === 0) {
    return { ...base, delivered: 0, status: 'empty' };
  }

  if (dryRun) {
    return { ...base, delivered: 0, status: 'dry' };
  }

  const claimed = await claimDailyNotice(orgId, date, {
    pending,
    counts,
    watchlistDue: dueWatchlist.length,
    targetId: first?.id ?? null,
  });
  if (!claimed) {
    return { ...base, delivered: 0, status: 'duplicate' };
  }

  const delivered = await notifyTenant(orgId, text);
  if (delivered === 0) {
    // Sin destinatario o proveedor caído: se dice y se deja el día en `failed`,
    // que es el único estado desde el que se puede reintentar.
    const error = 'sin destinatario o proveedor caído: el aviso no salió';
    await settleNotice(orgId, date, { error });
    return { ...base, delivered: 0, status: 'failed', error };
  }

  await settleNotice(orgId, date, { delivered });
  return { ...base, delivered, status: 'sent' };
}
