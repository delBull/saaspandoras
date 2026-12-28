import postgres from "postgres";

/**
 * Calendario de lanzamientos y publicaciones en canales externos.
 *
 * Esto NO es el calendario editorial: las piezas de Instagram/X viven en
 * `content_publications` / `x_posts` y se publican solas por API. Aquí se
 * agenda lo que publica una persona en un sitio de terceros — Hacker News,
 * Product Hunt, un directorio, una nota de prensa, un newsletter, una
 * comunidad — donde la API no existe o no se debe automatizar.
 *
 * Consecuencias de diseño:
 *
 * - `status` es la verdad de negocio y solo cambia por acción humana o por
 *   `markPublished()`. Un aviso enviado no marca nada como publicado.
 * - `payload.notified_at` es un mapa `{ "24h": ISO, "1h": ISO, "overdue": ISO }`:
 *   guarda cuándo salió cada aviso para que el cron horario no repita. La marca
 *   se **reclama de forma atómica antes de enviar** (`claimNotice`); si el
 *   envío falla, se libera para el siguiente tick. Así dos corridas concurrentes
 *   no duplican el aviso.
 * - `overdue` se pregunta **una sola vez** por evento (no cada 20 h durante 7
 *   días): si no se marcó publicado/saltado, el recordatorio termina y deja de
 *   sonar hasta que el humano confirme el estado.
 *
 * Tabla aditiva con `create table if not exists` (mismo criterio que
 * `lib/content/x-publisher.ts`): no hay migración de drizzle ni se toca ninguna
 * tabla existente.
 */

export const LAUNCH_KINDS = [
  "hn",
  "product_hunt",
  "directory",
  "pr",
  "newsletter",
  "community",
  /**
   * LinkedIn es manual por diseño: no hay API para publicar como una persona y
   * automatizar comentarios o invitaciones rompe su acuerdo de usuario. El
   * sistema **avisa y entrega el copy**; publica el dueño desde su perfil.
   * Ver `docs/LINKEDIN-ESTRATEGIA-MANUAL.md`.
   */
  "linkedin_post",
  "linkedin_comment",
  "linkedin_dm",
  "custom",
] as const;

export const LAUNCH_STATUSES = ["planned", "ready", "published", "skipped", "failed"] as const;

export type LaunchKind = (typeof LAUNCH_KINDS)[number];
export type LaunchStatus = (typeof LAUNCH_STATUSES)[number];

/** Ventanas de aviso, en horas antes del lanzamiento. */
export const REMINDER_HOURS = [24, 1] as const;
export type ReminderKey = `${(typeof REMINDER_HOURS)[number]}h`;

/**
 * Claves de deduplicación dentro de `payload.notified_at`.
 * `overdue` no usa ventana fija: se pregunta una sola vez por evento.
 */
export type NoticeKey = ReminderKey | "overdue";

/** Media de una pieza manual: URL pública si existe o ruta local/relativa. */
export type LaunchMedia = {
  /** Etiqueta legible (p. ej. «Tarjeta 1080×1350»). */
  label?: string;
  /** URL pública. Sólo se acepta http(s); no se inventa. */
  url?: string;
  /** Ruta cuando todavía no hay URL pública. */
  path?: string;
};

export type LaunchPayload = {
  /** Pasos concretos a repasar antes de publicar. Se imprimen en el aviso. */
  checklist?: string[];
  /** Texto final listo para pegar. El aviso lo incluye; el portal lo deja copiar. */
  copy?: string;
  /** Qué hace la persona: publicar, comentar en tal publicación, enviar invitación. */
  action?: string;
  /** A quién o en qué publicación. Criterio de selección, no una URL inventada. */
  target?: string;
  /** Explicación breve de la pieza para quien publica (el aviso la incluye). */
  description?: string;
  /** Media de la pieza: enlaces públicos o rutas locales, nunca inventadas. */
  media?: LaunchMedia | string | Array<LaunchMedia | string>;
  /** Atajo para una sola URL/ruta de media. */
  media_url?: string;
  /**
   * Ruta del portal donde vive el copy completo, para cuando el aviso se queda
   * en resumen. Se escribe sólo si la ruta existe; el aviso no inventa enlaces.
   */
  portal_path?: string;
  notified_at?: Partial<Record<NoticeKey, string>>;
  published_at?: string;
  published_url?: string;
  [key: string]: unknown;
};

export type LaunchEvent = {
  id: string;
  canonical_org_id: string;
  kind: LaunchKind;
  title: string;
  channel: string | null;
  url: string | null;
  scheduled_at: string;
  status: LaunchStatus;
  owner_collaborator_id: number | null;
  notes: string | null;
  payload: LaunchPayload;
};

export type LaunchEventInput = {
  kind: LaunchKind;
  title: string;
  channel?: string | null;
  url?: string | null;
  scheduledAt: string | Date;
  status?: LaunchStatus;
  ownerCollaboratorId?: number | null;
  notes?: string | null;
  payload?: LaunchPayload;
};

export const LAUNCH_KIND_LABELS: Record<LaunchKind, string> = {
  hn: "Hacker News",
  product_hunt: "Product Hunt",
  directory: "Directorio",
  pr: "Prensa",
  newsletter: "Newsletter",
  community: "Comunidad",
  linkedin_post: "LinkedIn · publicación",
  linkedin_comment: "LinkedIn · comentario",
  linkedin_dm: "LinkedIn · invitación",
  custom: "Canal propio",
};

const NOTICE_HEADING: Record<NoticeKey, string> = {
  "24h": "Lanzamiento en 24 h",
  "1h": "Lanzamiento en 1 hora",
  overdue: "¿Se publicó?",
};

const KIND_NOTICE: Record<LaunchKind, string> = {
  hn: "Hoy toca publicar en Hacker News: cuenta personal, sin enlace al producto en el cuerpo.",
  product_hunt: "Hoy toca publicar en Product Hunt: revisar el primer comentario y el orden de los assets.",
  directory: "Hoy toca enviar el alta en el directorio.",
  pr: "Hoy toca enviar la nota a prensa.",
  newsletter: "Hoy toca enviar el newsletter.",
  community: "Hoy toca publicar en la comunidad.",
  linkedin_post: "Hoy toca publicar desde el perfil personal. El sistema no publica por ti.",
  linkedin_comment: "Hoy toca comentar (no publicar): un comentario con criterio propio.",
  linkedin_dm: "Hoy toca enviar la invitación de conexión con nota, sin adjuntos.",
  custom: "Hoy toca publicar en el canal externo.",
};

let client: ReturnType<typeof postgres> | null = null;
/**
 * Cliente del módulo. Exportado para que otros módulos de marketing
 * (`lib/marketing/engagement.ts`) usen **el mismo pool** en lugar de abrir otro.
 */
export function sql() {
  if (!client) {
    const url =
      process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    // `create index if not exists` emite NOTICE en cada arranque en frío; no
    // aporta nada al log del cron.
    client = postgres(url, { ssl: "require", max: 3, idle_timeout: 20, onnotice: () => undefined });
  }
  return client;
}

let ready: Promise<unknown> | null = null;

/**
 * Crea `launch_events` si no existe. Idempotente y aditivo.
 *
 * `owner_collaborator_id` es una referencia blanda a `nexus_collaborators(id)`
 * a propósito: el calendario debe poder cargarse antes de que existan
 * colaboradores y no debe bloquear un tenant cuyo esquema aún no los tenga.
 *
 * Si añades un `kind`, tócalo en los **tres** sitios de este archivo:
 * `LAUNCH_KINDS`, el `create table` y el bloque `do $$` que rehace el `check`.
 * (El `Record<LaunchKind, …>` de las etiquetas obliga a pasar por el segundo.)
 */
export async function ensureLaunchSchema(): Promise<void> {
  if (!ready) {
    ready = sql()`
      create table if not exists launch_events (
        id                    uuid primary key default gen_random_uuid(),
        canonical_org_id      text not null,
        kind                  text not null
                              check (kind in ('hn','product_hunt','directory','pr','newsletter','community','linkedin_post','linkedin_comment','linkedin_dm','custom')),
        title                 text not null,
        channel               text,
        url                   text,
        scheduled_at          timestamptz not null,
        status                text not null default 'planned'
                              check (status in ('planned','ready','published','skipped','failed')),
        owner_collaborator_id integer,
        notes                 text,
        payload               jsonb not null default '{}'::jsonb,
        created_at            timestamptz not null default now(),
        updated_at            timestamptz not null default now(),
        unique (canonical_org_id, kind, title)
      )
    `
      // La tabla existe desde antes de LinkedIn: `create table if not exists`
      // no toca el `check` ya creado. Se rehace sólo si le falta algún kind —
      // la comparación es literal para que correr esto dos veces no haga nada.
      .then(
        () => sql()`
          do $migrate$
          declare current_def text;
          begin
            select pg_get_constraintdef(c.oid) into current_def
              from pg_constraint c
             where c.conrelid = 'launch_events'::regclass
               and c.conname = 'launch_events_kind_check';
            if current_def is null or position('linkedin_post' in current_def) = 0 then
              alter table launch_events drop constraint if exists launch_events_kind_check;
              alter table launch_events add constraint launch_events_kind_check check (
                kind in ('hn','product_hunt','directory','pr','newsletter','community','linkedin_post','linkedin_comment','linkedin_dm','custom')
              );
            end if;
          end
          $migrate$
        `,
      )
      .then(() => sql()`create index if not exists launch_events_org_scheduled_idx on launch_events (canonical_org_id, scheduled_at)`)
      .then(() => sql()`create index if not exists launch_events_pending_idx on launch_events (status, scheduled_at) where status in ('planned','ready')`)
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready.then(() => undefined);
}

function toIso(value: string | Date): string {
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

/**
 * Alta o actualización de un evento, por la clave natural
 * `(canonical_org_id, kind, title)`. Volver a correr un seed no duplica ni
 * reescribe `status` de un evento ya publicado.
 */
export async function upsertLaunchEvent(
  orgId: string,
  input: LaunchEventInput,
): Promise<LaunchEvent> {
  await ensureLaunchSchema();
  const db = sql();
  const rows = await db<LaunchEvent[]>`
    insert into launch_events (
      canonical_org_id, kind, title, channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
    )
    values (
      ${orgId}, ${input.kind}, ${input.title}, ${input.channel ?? null}, ${input.url ?? null},
      ${toIso(input.scheduledAt)}, ${input.status ?? "planned"},
      ${input.ownerCollaboratorId ?? null}, ${input.notes ?? null},
      ${db.json((input.payload ?? {}) as never)}
    )
    on conflict (canonical_org_id, kind, title) do update
      set channel               = excluded.channel,
          url                   = excluded.url,
          scheduled_at          = excluded.scheduled_at,
          owner_collaborator_id = excluded.owner_collaborator_id,
          notes                 = excluded.notes,
          payload               = launch_events.payload || excluded.payload,
          updated_at            = now()
    returning id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
  `;
  return rows[0]!;
}

/**
 * Ventana de aviso para un cron horario.
 *
 * Con un tick cada hora, la ventana debe cubrir una hora completa antes del
 * evento: `(hoursBefore - 1, hoursBefore]`. Antes de esto la ventana era
 * `(hoursBefore / 2, hoursBefore]`; un evento a las :30 quedaba justo fuera
 * del límite estricto y se perdía el aviso de 1 h (y el de 24 h si el tick se
 * retrasaba). Para 24 h la ventana es `(23, 24]`; para 1 h, `(0, 1]`.
 */
export function reminderWindow(hoursBefore: number): {
  minExclusiveHours: number;
  maxInclusiveHours: number;
} {
  if (!Number.isFinite(hoursBefore) || hoursBefore <= 0) {
    throw new Error(`hoursBefore inválido: ${hoursBefore}`);
  }
  return {
    minExclusiveHours: Math.max(0, hoursBefore - 1),
    maxInclusiveHours: hoursBefore,
  };
}

/**
 * Eventos que necesitan el aviso de `hoursBefore` horas antes y todavía no lo
 * recibieron.
 */
export async function dueForReminder(
  orgId: string,
  hoursBefore: number,
  now: Date = new Date(),
): Promise<LaunchEvent[]> {
  await ensureLaunchSchema();
  // El llamador solo pasa ventanas de `REMINDER_HOURS` (24, 1): la clave de
  // deduplicación es literal para que no se pueda inventar una ventana nueva
  // sin añadirla también aquí.
  const key = `${hoursBefore}h` as ReminderKey;
  const window = reminderWindow(hoursBefore);
  const db = sql();
  const at = now.toISOString();
  const rows = await db<LaunchEvent[]>`
    select id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
    from launch_events
    where canonical_org_id = ${orgId}
      and status in ('planned','ready')
      and scheduled_at > ${at}::timestamptz + (${window.minExclusiveHours} || ' hours')::interval
      and scheduled_at <= ${at}::timestamptz + (${window.maxInclusiveHours} || ' hours')::interval
      and coalesce(payload -> 'notified_at' ->> ${key}::text, '') = ''
    order by scheduled_at
  `;
  return rows;
}

/**
 * ¿Este evento todavía permite el aviso de vencido?
 *
 * El recordatorio de vencido se envía una sola vez por evento. Si el humano no
 * marca publicado/saltado, no se repite: el estado queda visible en el portal y
 * el cron deja de insistir. Regla pura para poder probarla sin base de datos.
 */
export function isOverdueNoticeDue(payload: LaunchPayload | null | undefined): boolean {
  return !payload?.notified_at?.overdue;
}

/**
 * Eventos que ya pasaron y siguen sin marcarse como publicados (o saltados).
 * Ventana de 7 días: pasado ese plazo el evento deja de preguntar. El filtro de
 * `overdue` es defensivo (el SQL ya exige la clave vacía): un valor corrupto
 * en `notified_at` no tumba la corrida.
 */
export async function overdueUnconfirmed(
  orgId: string,
  now: Date = new Date(),
): Promise<LaunchEvent[]> {
  await ensureLaunchSchema();
  const db = sql();
  const rows = await db<LaunchEvent[]>`
    select id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
    from launch_events
    where canonical_org_id = ${orgId}
      and status in ('planned','ready')
      and scheduled_at < ${now.toISOString()}::timestamptz
      and scheduled_at > ${now.toISOString()}::timestamptz - interval '7 days'
      and coalesce(payload -> 'notified_at' ->> 'overdue', '') = ''
    order by scheduled_at
  `;

  return rows.filter((row) => isOverdueNoticeDue(row.payload));
}

/** Próximos `days` días, sin los ya publicados o descartados. */
export async function listUpcoming(orgId: string, days = 30): Promise<LaunchEvent[]> {
  await ensureLaunchSchema();
  const db = sql();
  const rows = await db<LaunchEvent[]>`
    select id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
    from launch_events
    where canonical_org_id = ${orgId}
      and status in ('planned','ready')
      and scheduled_at >= now() - interval '7 days'
      and scheduled_at <= now() + (${days} || ' days')::interval
    order by scheduled_at
  `;
  return rows;
}

/**
 * Un evento por id, siempre acotado a la organización resuelta en servidor.
 * Devuelve `null` si no existe o si el id es inválido.
 */
export async function getLaunchEvent(orgId: string, id: string): Promise<LaunchEvent | null> {
  if (!isLaunchEventId(id)) return null;
  await ensureLaunchSchema();
  const db = sql();
  const rows = await db<LaunchEvent[]>`
    select id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
    from launch_events
    where canonical_org_id = ${orgId}
      and id = ${id}::uuid
    limit 1
  `;
  return rows[0] ?? null;
}

/**
 * Marca un evento como publicado, saltado o fallido. `idOrTitle` es un uuid o
 * el título exacto; el llamador debe pasar el `orgId` resuelto en servidor
 * (nunca el que manda el cliente).
 *
 * Devuelve `null` si no existe en esa organización: un id de otro tenant no
 * actualiza nada.
 */
export async function markPublished(
  orgId: string,
  idOrTitle: string,
  extra: { url?: string | null; notes?: string | null; status?: "published" | "skipped" | "failed" } = {},
): Promise<LaunchEvent | null> {
  await ensureLaunchSchema();
  const db = sql();
  const byUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrTitle);
  const status = extra.status ?? "published";
  // `published_at` solo tiene sentido si salió: un `skipped` no publicó nada.
  const patch =
    status === "published"
      ? {
          published_at: new Date().toISOString(),
          ...(extra.url ? { published_url: extra.url } : {}),
        }
      : { ...(extra.url ? { published_url: extra.url } : {}) };
  const rows = await db<LaunchEvent[]>`
    update launch_events
       set status     = ${status},
           notes      = coalesce(${extra.notes ?? null}, notes),
           payload    = coalesce(payload, '{}'::jsonb) || ${db.json(patch as never)},
           updated_at = now()
     where canonical_org_id = ${orgId}
       and ${byUuid ? db`id = ${idOrTitle}::uuid` : db`title = ${idOrTitle}`}
    returning id, canonical_org_id, kind, title,
      channel, url, scheduled_at, status,
      owner_collaborator_id, notes, payload
  `;
  return rows[0] ?? null;
}

/**
 * Reclama de forma atómica la marca anti-repetición **antes** de enviar.
 * Devuelve el sello ISO si esta corrida ganó el claim, o `null` si otra corrida
 * ya había marcado la clave (no se envía nada: sin duplicados).
 */
export async function claimNotice(
  orgId: string,
  id: string,
  key: NoticeKey,
): Promise<string | null> {
  const db = sql();
  const rows = await db<{ at: string | null }[]>`
    update launch_events
       set payload = jsonb_set(
             coalesce(payload, '{}'::jsonb),
             '{notified_at}',
             coalesce(payload -> 'notified_at', '{}'::jsonb)
               || jsonb_build_object(${key}::text, ${new Date().toISOString()}::text),
             true
           ),
           updated_at = now()
     where id = ${id}::uuid
       and canonical_org_id = ${orgId}
       and coalesce(payload -> 'notified_at' ->> ${key}::text, '') = ''
    returning payload -> 'notified_at' ->> ${key}::text as at
  `;
  return rows[0]?.at ?? null;
}

/**
 * Libera un claim si el envío falló (ningún canal entregó), para que el
 * siguiente tick reintente. Solo borra la clave si sigue valiendo el sello que
 * escribió esta corrida.
 */
export async function releaseNotice(
  orgId: string,
  id: string,
  key: NoticeKey,
  claimedAt: string,
): Promise<void> {
  const db = sql();
  await db`
    update launch_events
       set payload = jsonb_set(
             coalesce(payload, '{}'::jsonb),
             '{notified_at}',
             coalesce(payload -> 'notified_at', '{}'::jsonb) - ${key}::text,
             true
           ),
           updated_at = now()
     where id = ${id}::uuid
       and canonical_org_id = ${orgId}
       and payload -> 'notified_at' ->> ${key}::text = ${claimedAt}::text
  `;
}

/**
 * Escape del subconjunto de HTML que entiende Telegram (`parse_mode: HTML`).
 * Exportado: los avisos de engagement redactan igual y no deben tener su propia
 * copia de la tabla de escapes.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatWhen(iso: string): string {
  return `${new Date(iso).toLocaleString("es-MX", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  })} (CDMX)`;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/**
 * Base pública del admin para los enlaces de los avisos. En producción debe
 * resolver al dashboard público (no localhost): el botón de Discord abre el
 * navegador externo del operador para iniciar sesión con wallet.
 */
export function launchAdminBaseUrl(): string {
  const configured = (process.env.LAUNCH_ADMIN_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured && isHttpUrl(configured)) return configured;
  return 'https://dash.pandoras.finance';
}

/** Ruta directa al evento en la consola admin (wallet login + confirmación). */
export function launchAdminPath(eventId: string): string {
  return `/admin/launch-events?event=${encodeURIComponent(eventId)}`;
}

export function launchAdminUrl(eventId: string): string {
  return `${launchAdminBaseUrl()}${launchAdminPath(eventId)}`;
}

const LAUNCH_EVENT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLaunchEventId(value: unknown): value is string {
  return typeof value === 'string' && LAUNCH_EVENT_ID_RE.test(value);
}

export type DiscordLinkButton = {
  type: 2;
  style: 5;
  label: string;
  url: string;
};

export type DiscordActionRow = {
  type: 1;
  components: DiscordLinkButton[];
};

/**
 * Botones de enlace para el aviso de Discord. Son style 5 (link): no requieren
 * endpoint de interacciones ni conceden autoridad. Abren el navegador externo
 * (Chrome si es el predeterminado) en la consola admin, donde la sesión de
 * wallet autoriza y confirma el estado real del evento.
 */
function truncateDiscord(value: string, max: number): string {
  const text = String(value || "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

function isHttpLink(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return /^https?:\/\//i.test(text) ? text : null;
}

/**
 * Embed de Discord para avisos de lanzamiento (LinkedIn, HN, etc.).
 *
 * Reemplaza el muro de texto por una tarjeta escaneable: qué es, cuándo,
 * dónde, qué hacer, enlaces accionables, copy y checklist. Los límites son los
 * de Discord (title 256, field value 1024, descripción 4096).
 */
export function buildLaunchDiscordEmbed(
  event: LaunchEvent,
  notice: NoticeKey,
): Record<string, unknown> {
  const payload = event.payload ?? {};
  const action = typeof payload.action === "string" ? payload.action.trim() : "";
  const target = typeof payload.target === "string" ? payload.target.trim() : "";
  const copy = typeof payload.copy === "string" ? payload.copy.trim() : "";
  const description =
    typeof payload.description === "string" ? payload.description.trim() : "";
  const firstComment = isHttpLink(payload.first_comment);
  const media = launchMedia(payload);
  const channelUrl = isHttpLink(event.url);
  const adminUrl = launchAdminUrl(event.id);
  const color = notice === "overdue" ? 0xef4444 : notice === "1h" ? 0xf59e0b : 0x3b82f6;

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

  if (notice === "overdue") {
    const hours = Math.max(
      1,
      Math.round((Date.now() - new Date(event.scheduled_at).getTime()) / 3_600_000),
    );
    const days = Math.floor(hours / 24);
    fields.push({
      name: "Qué pasa",
      value: truncateDiscord(
        `Pasó hace ${days >= 1 ? `${days} día${days === 1 ? "" : "s"}` : `${hours} h`} y sigue como \`${event.status}\`. Si ya salió, confírmalo en Admin; si no, márcalo como \`skipped\` con una nota.`,
        1024,
      ),
    });
  } else {
    fields.push({
      name: "Cuándo",
      value: formatWhen(event.scheduled_at),
      inline: true,
    });
    fields.push({
      name: "Dónde",
      value: truncateDiscord(
        [event.channel || "Canal externo", channelUrl ? `[Abrir canal](${channelUrl})` : null]
          .filter(Boolean)
          .join("\n"),
        1024,
      ),
      inline: true,
    });
    fields.push({
      name: "Qué hacer",
      value: truncateDiscord(
        [action || KIND_NOTICE[event.kind], target ? `Para: ${target}` : null]
          .filter(Boolean)
          .join("\n"),
        1024,
      ),
    });
    if (description) {
      fields.push({ name: "Descripción", value: truncateDiscord(description, 1024) });
    }
  }

  const links: string[] = [];
  if (channelUrl) links.push(`[Abrir canal](${channelUrl})`);
  links.push(`[Abrir en Admin · confirmar publicado](${adminUrl})`);
  if (firstComment) links.push(`[Primer comentario](${firstComment})`);
  for (const item of media.slice(0, 5)) {
    const label = item.label || (item.url ? "Media" : "Archivo local");
    if (item.url) links.push(`[${label}](${item.url})`);
    else if (item.path) links.push(`\`${label}: ${item.path}\``);
  }
  if (links.length) {
    fields.push({ name: "Enlaces", value: truncateDiscord(links.join("\n"), 1024) });
  }

  if (copy) {
    const code = `\`\`\`\n${copy}\n\`\`\``;
    const fits = code.length <= 1024;
    fields.push({
      name: "Copy",
      value: fits
        ? code
        : `${truncateDiscord(copy, 880)}\n… copy completo en [Admin](${adminUrl})`,
    });
  }

  const checklist = Array.isArray(payload.checklist) ? payload.checklist : [];
  if (checklist.length) {
    const items = checklist
      .slice(0, 7)
      .map((item) => `• ${truncateDiscord(String(item), 140)}`)
      .join("\n");
    fields.push({
      name: "Checklist",
      value: truncateDiscord(
        checklist.length > 7 ? `${items}\n… ${checklist.length - 7} pasos más en Admin` : items,
        1024,
      ),
    });
  }

  return {
    title: truncateDiscord(
      `${NOTICE_HEADING[notice]} · ${LAUNCH_KIND_LABELS[event.kind]}`,
      256,
    ),
    url: channelUrl || adminUrl,
    description: truncateDiscord(`**${event.title}**`, 4096),
    color,
    fields: fields.slice(0, 25),
    footer: {
      text: truncateDiscord(`${event.canonical_org_id} · ${event.id}`, 2048),
    },
  };
}

export function buildLaunchDiscordComponents(event: LaunchEvent): DiscordActionRow[] {
  const buttons: DiscordLinkButton[] = [];
  if (event.canonical_org_id === 'pandoras') {
    buttons.push({
      type: 2,
      style: 5,
      label: 'Abrir en Admin',
      url: launchAdminUrl(event.id),
    });
  }
  const channelUrl = typeof event.url === 'string' ? event.url.trim() : '';
  if (channelUrl && isHttpUrl(channelUrl)) {
    buttons.push({
      type: 2,
      style: 5,
      label: 'Abrir canal',
      url: channelUrl,
    });
  }
  if (buttons.length === 0) return [];
  return [{ type: 1, components: buttons }];
}

function normalizeLaunchMedia(value: unknown): LaunchMedia | null {
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return null;
    return isHttpUrl(raw) ? { url: raw } : { path: raw };
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const label = typeof record.label === "string" ? record.label.trim() : "";
  const url = typeof record.url === "string" && isHttpUrl(record.url.trim()) ? record.url.trim() : "";
  const path = typeof record.path === "string" ? record.path.trim() : "";
  if (!url && !path) return null;
  return {
    ...(label ? { label } : {}),
    ...(url ? { url } : {}),
    ...(path ? { path } : {}),
  };
}

/**
 * Normaliza `payload.media` / `payload.media_url` a una lista estable.
 * Acepta strings (URL o ruta) y objetos `{ label, url, path }`. Una URL sólo
 * se considera enlace si es http(s); lo demás se muestra como ruta, no como
 * link inventado.
 */
export function launchMedia(payload: LaunchPayload | null | undefined): LaunchMedia[] {
  const items: LaunchMedia[] = [];
  const raw = payload?.media;
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const item = normalizeLaunchMedia(entry);
      if (item) items.push(item);
    }
  } else {
    const item = normalizeLaunchMedia(raw);
    if (item) items.push(item);
  }
  const single = normalizeLaunchMedia(payload?.media_url);
  if (single) {
    const duplicate = items.some(
      (item) =>
        (single.url && item.url === single.url) || (single.path && item.path === single.path),
    );
    if (!duplicate) items.push(single);
  }
  return items;
}

/**
 * Texto del aviso. Telegram con `parse_mode: HTML`: todo lo dinámico se escapa.
 * Sin enlaces inventados: si el evento no trae `url`, no hay botón al canal.
 *
 * Incluye **acción y copy**: el aviso es el entregable, no un recordatorio de
 * que existe un evento. Si el copy no cabe en un mensaje de Telegram, el cron
 * manda el resumen (`buildLaunchNotice` con `includeCopy: false`) y el copy
 * completo sigue en `payload.copy`, visible en el portal.
 */
export function buildLaunchNotice(
  event: LaunchEvent,
  notice: NoticeKey,
  options: { includeCopy?: boolean } = {},
): string {
  const includeCopy = options.includeCopy !== false;
  const action = typeof event.payload?.action === "string" ? event.payload.action.trim() : "";
  const target = typeof event.payload?.target === "string" ? event.payload.target.trim() : "";
  const copy = typeof event.payload?.copy === "string" ? event.payload.copy.trim() : "";
  const description =
    typeof event.payload?.description === "string" ? event.payload.description.trim() : "";
  const media = launchMedia(event.payload);
  const portalPath =
    typeof event.payload?.portal_path === "string" ? event.payload.portal_path.trim() : "";

  const lines: string[] = [`<b>${NOTICE_HEADING[notice]}</b>`];

  if (notice === "overdue") {
    const hours = Math.max(
      1,
      Math.round((Date.now() - new Date(event.scheduled_at).getTime()) / 3_600_000),
    );
    const days = Math.floor(hours / 24);
    lines.push(
      `${escapeHtml(LAUNCH_KIND_LABELS[event.kind])} · ${escapeHtml(event.title)}`,
      `Pasó hace ${days >= 1 ? `${days} día${days === 1 ? "" : "s"}` : `${hours} h`} y sigue como <code>${event.status}</code>.`,
      "Si ya salió, confírmalo en el admin; si se cayó, márcalo como <code>skipped</code> con una nota.",
    );
  } else {
    lines.push(
      `${escapeHtml(LAUNCH_KIND_LABELS[event.kind])} · ${escapeHtml(event.title)}`,
      formatWhen(event.scheduled_at),
    );
    if (event.channel) lines.push(`Canal: ${escapeHtml(event.channel)}`);
    if (description) lines.push("", "<b>Descripción</b>", escapeHtml(description));

    if (action) lines.push("", "<b>Acción</b>", escapeHtml(action));
    if (target) lines.push(`<b>Para</b> ${escapeHtml(target)}`);

    if (media.length) {
      lines.push("", "<b>Media</b>");
      for (const item of media.slice(0, 8)) {
        const label = item.label ? `${escapeHtml(item.label)}: ` : "";
        if (item.url) {
          lines.push(
            `• ${label}<a href="${escapeHtml(item.url)}">${escapeHtml(item.label || item.url)}</a>`,
          );
        } else if (item.path) {
          lines.push(`• ${label}<code>${escapeHtml(item.path)}</code>`);
        }
      }
    }

    if (copy) {
      if (includeCopy) {
        lines.push("", "<b>Copy</b>", `<pre>${escapeHtml(copy)}</pre>`);
      } else {
        lines.push(
          "",
          "El copy completo está en el evento" +
            (portalPath ? ` y en <code>${escapeHtml(portalPath)}</code>` : "") +
            " (botón «copiar»).",
        );
      }
    }

    const checklist = event.payload?.checklist ?? [];
    if (checklist.length) {
      lines.push("", "<b>Checklist</b>");
      for (const item of checklist.slice(0, 10)) lines.push(`• ${escapeHtml(item)}`);
    }

    if (!action) lines.push("", escapeHtml(KIND_NOTICE[event.kind]));
  }

  if (event.url) lines.push("", `<a href="${escapeHtml(event.url)}">Abrir el canal</a>`);
  if (event.canonical_org_id === "pandoras") {
    lines.push(
      `<a href="${escapeHtml(launchAdminUrl(event.id))}">Abrir en Admin (confirmar publicado)</a>`,
    );
  }
  lines.push(`<code>${event.id}</code>`);

  return lines.join("\n");
}

/** Límite de Telegram para un mensaje: 4096. Se deja margen para no cortar. */
const TELEGRAM_BUDGET = 3900;

/**
 * Aviso ajustado al límite de Telegram: completo si cabe, resumen si no.
 * `summarized` es la verdad de lo que salió, no una estimación.
 */
export function fitLaunchNotice(
  event: LaunchEvent,
  notice: NoticeKey,
): { text: string; summarized: boolean } {
  const full = buildLaunchNotice(event, notice, { includeCopy: true });
  if (full.length <= TELEGRAM_BUDGET) return { text: full, summarized: false };
  return { text: buildLaunchNotice(event, notice, { includeCopy: false }), summarized: true };
}

export type LaunchReminderRun = {
  dryRun: boolean;
  orgId: string;
  evaluated: number;
  notices: Array<{ id: string; notice: NoticeKey; title: string; text: string; summarized: boolean }>;
  /** Avisos entregados al canal configurado (Discord o Telegram). */
  sent: number;
  /** Avisos que salieron como resumen porque el copy no cabía en un mensaje. */
  summarized: number;
  /** Avisos sin destinatario o con el proveedor caído: se reintentan al siguiente tick. */
  unmarked: number;
  /** Avisos que otra corrida ya había marcado (carrera real, no el cron normal). */
  duplicates: number;
};

/**
 * Corrida del cron: selecciona, redacta, envía y marca.
 *
 * `dryRun` devuelve los textos y **no** envía ni marca nada.
 */
export async function runLaunchReminders(
  orgId = "pandoras",
  options: { dryRun?: boolean; now?: Date } = {},
): Promise<LaunchReminderRun> {
  const dryRun = options.dryRun === true;
  const now = options.now ?? new Date();
  await ensureLaunchSchema();

  const queue: Array<{ event: LaunchEvent; notice: NoticeKey }> = [];
  for (const hours of REMINDER_HOURS) {
    const due = await dueForReminder(orgId, hours, now);
    for (const event of due) queue.push({ event, notice: `${hours}h` as NoticeKey });
  }
  for (const event of await overdueUnconfirmed(orgId, now)) {
    queue.push({ event, notice: "overdue" });
  }

  // Se redacta una sola vez y se envía exactamente lo que se redactó: el
  // mensaje del `dry=1` es el que saldría de verdad. Para Discord se conserva
  // el aviso completo (se parte en chunks); para Telegram se usa el ajuste
  // presupuestado como respaldo.
  const fitted = queue.map(({ event, notice }) => {
    const fittedNotice = fitLaunchNotice(event, notice);
    return {
      id: event.id,
      notice,
      title: event.title,
      orgId: event.canonical_org_id,
      ...fittedNotice,
      fullText: buildLaunchNotice(event, notice, { includeCopy: true }),
      discordComponents: buildLaunchDiscordComponents(event),
      discordEmbed: buildLaunchDiscordEmbed(event, notice),
    };
  });

  const notices = fitted.map(({ id, notice, title, text, summarized }) => ({
    id,
    notice,
    title,
    text,
    summarized,
  }));

  if (dryRun) {
    return {
      dryRun: true,
      orgId,
      evaluated: queue.length,
      notices,
      sent: 0,
      summarized: notices.filter((notice) => notice.summarized).length,
      unmarked: 0,
      duplicates: 0,
    };
  }

  let sent = 0;
  let unmarked = 0;
  let duplicates = 0;

  for (const item of fitted) {
    // Claim atómico antes de enviar: si otra corrida ya reclamó esta clave,
    // ésta sobra y no vuelve a mandar el aviso.
    const claimStamp = await claimNotice(item.orgId, item.id, item.notice);
    if (!claimStamp) {
      duplicates += 1;
      continue;
    }

    // `notifyTenant` filtra por `canonical_org_id`: el aviso nunca cruza de
    // organización, aunque el evento sea del equipo central. Discord recibe
    // el aviso completo; Telegram recibe el texto ajustado a su límite.
    const delivered = await notifyTenant(item.orgId, item.fullText, {
      telegramText: item.text,
      discordComponents: item.discordComponents,
      discordEmbeds: [item.discordEmbed],
    });
    if (delivered === 0) {
      // Sin destinatario o proveedor caído: se libera el claim para que el
      // siguiente tick reintente.
      await releaseNotice(item.orgId, item.id, item.notice, claimStamp);
      unmarked += 1;
      continue;
    }
    sent += 1;
  }

  return {
    dryRun: false,
    orgId,
    evaluated: queue.length,
    notices,
    sent,
    summarized: notices.filter((notice) => notice.summarized).length,
    unmarked,
    duplicates,
  };
}

/**
 * Entrega del aviso. Se prefiere **Discord por webhook** cuando está configurado
 * (un solo secreto, sin depender de que alguien tenga Telegram vinculado) y se
 * cae a Telegram si no hay webhook o si el webhook falla.
 *
 * Devuelve cuántos canales entregaron. Cero significa «no entregado» y el cron
 * no marca el aviso, para reintentar en el siguiente tick.
 *
 * Exportada para reutilizarla en los avisos de engagement
 * (`lib/marketing/engagement.ts`): mismo orden de canales, mismo criterio de
 * «cero = no entregado».
 */
export async function notifyTenant(
  orgId: string,
  text: string,
  options: {
    telegramText?: string;
    discordComponents?: DiscordActionRow[];
    /** Si viene, Discord recibe una tarjeta (embed) en lugar del texto plano. */
    discordEmbeds?: Array<Record<string, unknown>>;
  } = {},
): Promise<number> {
  // El webhook de Discord es del canal de Pandora's: sólo se usa para eventos
  // de esa organización. Un evento de otro tenant no debe aparecer ahí; cae a
  // su propio Telegram.
  const webhook =
    orgId === "pandoras"
      ? process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS || process.env.DISCORD_WEBHOOK_URL
      : process.env.DISCORD_WEBHOOK_URL;

  if (webhook) {
    try {
      if (options.discordEmbeds?.length) {
        const embedBody = (withComponents: boolean) =>
          JSON.stringify({
            embeds: options.discordEmbeds,
            ...(withComponents && options.discordComponents?.length
              ? { components: options.discordComponents }
              : {}),
          });
        let res = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: embedBody(true),
        });
        if (!res.ok && options.discordComponents?.length) {
          console.warn(
            "[launches] Discord rechazó los botones del embed con",
            res.status,
            "· se reintenta sin componentes",
          );
          res = await fetch(webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: embedBody(false),
          });
        }
        if (res.ok) return 1;
        console.warn(
          "[launches] Discord rechazó el embed con",
          res.status,
          "· se intenta como texto",
        );
      }

      // Discord muestra el texto tal cual: el HTML del aviso se convierte y
      // se parte en mensajes ≤ 1990 caracteres para no cortar descripción,
      // media, copy o checklist a mitad de línea. Los botones de enlace van
      // solo en el último mensaje para no repetirlos entre fragmentos.
      const chunks = splitDiscordText(toDiscordText(text));
      let delivered = 0;
      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index]!;
        const components =
          index === chunks.length - 1 && options.discordComponents?.length
            ? options.discordComponents
            : undefined;
        let res = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(components ? { content: chunk, components } : { content: chunk }),
        });
        if (!res.ok && components) {
          // Si el webhook rechaza componentes (p. ej. webhook con formato
          // distinto), reintenta sin botones: los enlaces siguen en el texto.
          console.warn(
            "[launches] Discord rechazó los botones con",
            res.status,
            "· se reintenta sin componentes",
          );
          res = await fetch(webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: chunk }),
          });
        }
        if (!res.ok) {
          console.warn("[launches] Discord respondió", res.status, "· se intenta Telegram");
          break;
        }
        delivered += 1;
      }
      if (delivered === chunks.length) return 1;
      if (delivered > 0) {
        console.warn(
          "[launches] Discord entregó",
          delivered,
          "de",
          chunks.length,
          "partes · se completa por Telegram",
        );
      }
    } catch (error) {
      console.warn("[launches] Discord falló:", (error as Error)?.message ?? error);
    }
  }

  const { notifyTenantTelegram } = await import("@/lib/nexus/telegram-notify");
  return notifyTenantTelegram(orgId, options.telegramText ?? text);
}

/** Límite de Discord para `content`: 2000. Se deja margen para no cortar. */
export const DISCORD_MESSAGE_BUDGET = 1990;

/**
 * Parte el texto ya convertido a markdown de Discord en mensajes que quepan
 * en el límite del webhook. Prefiere cortar en salto de línea y, si no hay,
 * en espacio; nunca devuelve un chunk mayor que `limit`.
 */
export function splitDiscordText(text: string, limit = DISCORD_MESSAGE_BUDGET): string[] {
  const max = Math.max(1, Math.floor(limit));
  if (text.length <= max) return text ? [text] : [];
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < Math.floor(max / 2)) cut = rest.lastIndexOf(" ", max);
    if (cut < Math.floor(max / 2)) cut = max;
    const head = rest.slice(0, cut).trimEnd();
    if (head) chunks.push(head);
    rest = rest.slice(cut).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/**
 * El aviso se redacta en el subconjunto de HTML que entiende Telegram. Discord
 * no interpreta HTML, así que se traduce a su markdown y se desescapa el texto.
 */
export function toDiscordText(html: string): string {
  return html
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, "$2 → $1")
    .replace(/<\/?b>/g, "**")
    .replace(/<\/?pre>/g, "```")
    .replace(/<\/?code>/g, "`")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
