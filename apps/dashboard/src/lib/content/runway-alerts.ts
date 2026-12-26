import postgres from 'postgres';
import type { ChannelRunway, OrgRunway } from './runway';

/**
 * Estado y deduplicación de alertas del radar de contenido.
 *
 * Tabla aditiva `content_runway_alerts`. Sólo se registra una fila cuando la
 * alerta fue entregada (2xx real); así un fallo de Telegram/Discord se reintenta
 * en la siguiente corrida en vez de perderse.
 */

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
export async function ensureRunwayAlertsSchema(): Promise<void> {
  if (!ready) {
    ready = (async (): Promise<void> => {
      const db = sql();
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('hermes_content_runway_alerts_v1'))`;
        await tx`
          create table if not exists content_runway_alerts (
            id               uuid primary key default gen_random_uuid(),
            canonical_org_id text not null,
            channel          text not null,
            level            text not null,
            dedupe_key       text not null unique,
            payload          jsonb not null default '{}'::jsonb,
            delivered        boolean not null default false,
            created_at       timestamptz not null default now(),
            sent_at          timestamptz
          )
        `;
        await tx`
          create index if not exists content_runway_alerts_org_channel_sent_idx
          on content_runway_alerts (canonical_org_id, channel, sent_at desc)
        `;
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

export interface DueRunwayAlert {
  org: string;
  dueChannels: ChannelRunway[];
  highestLevel: OrgRunway['highestLevel'];
}

const COOLDOWN_MS: Record<'warning' | 'critical', number> = {
  warning: 48 * 60 * 60 * 1000,
  critical: 24 * 60 * 60 * 1000,
};

/**
 * Decide qué canales deben notificar en esta corrida:
 * - nivel nuevo (cambio de ámbar a rojo o viceversa) => avisa de inmediato;
 * - mismo nivel => respeta cooldown (48 h ámbar / 24 h rojo);
 * - sin alerta previa => avisa.
 */
export async function findDueRunwayAlerts(
  runways: OrgRunway[],
  now: Date,
  options: { dryRun?: boolean } = {},
): Promise<DueRunwayAlert[]> {
  const due: DueRunwayAlert[] = [];
  const candidates = runways
    .map((runway) => ({ runway, dueChannels: runway.alerts }))
    .filter((entry) => entry.dueChannels.length > 0);
  if (!candidates.length) return [];

  if (options.dryRun) {
    return candidates.map(({ runway, dueChannels }) => ({
      org: runway.org,
      dueChannels,
      highestLevel: runway.highestLevel,
    }));
  }

  const db = sql();
  const lastRows = await db<Array<{
    canonical_org_id: string;
    channel: string;
    level: string;
    sent_at: Date | null;
  }>>`
    select distinct on (canonical_org_id, channel)
           canonical_org_id, channel, level, sent_at
      from content_runway_alerts
     where delivered = true
     order by canonical_org_id, channel, sent_at desc
  `;
  const lastByKey = new Map(
    lastRows.map((row) => [`${row.canonical_org_id}:${row.channel}`, row] as const),
  );

  for (const { runway, dueChannels } of candidates) {
    const dueChannelsFiltered = dueChannels.filter((channel) => {
      if (channel.level !== 'warning' && channel.level !== 'critical') return false;
      const last = lastByKey.get(`${runway.org}:${channel.channel}`);
      if (!last) return true;
      if (last.level !== channel.level) return true;
      const sentAt = last.sent_at ? new Date(last.sent_at).getTime() : 0;
      const cooldown = COOLDOWN_MS[channel.level];
      return !sentAt || now.getTime() - sentAt >= cooldown;
    });
    if (!dueChannelsFiltered.length) continue;
    const highestLevel = dueChannelsFiltered.some((channel) => channel.level === 'critical')
      ? 'critical'
      : 'warning';
    due.push({ org: runway.org, dueChannels: dueChannelsFiltered, highestLevel });
  }

  return due;
}

export async function recordRunwayAlerts(input: {
  org: string;
  channels: ChannelRunway[];
  sentAt: Date;
}): Promise<void> {
  const db = sql();
  for (const channel of input.channels) {
    if (channel.level !== 'warning' && channel.level !== 'critical') continue;
    const dedupeKey = `runway:${input.org}:${channel.channel}:${channel.level}:${input.sentAt.toISOString().slice(0, 13)}`;
    await db`
      insert into content_runway_alerts
        (canonical_org_id, channel, level, dedupe_key, payload, delivered, sent_at)
      values
        (${input.org}, ${channel.channel}, ${channel.level}, ${dedupeKey},
         ${JSON.stringify({
           pieces: channel.pieces,
           daysRunway: channel.daysRunway,
           detail: channel.detail,
           action: channel.action,
         })}::jsonb,
         true, ${input.sentAt})
      on conflict (dedupe_key) do nothing
    `;
  }
}

export async function hasWeeklyDigestBeenSent(dateKey: string): Promise<boolean> {
  const db = sql();
  const rows = await db<Array<{ id: string }>>`
    select id from content_runway_alerts
     where dedupe_key = ${`weekly:${dateKey}`}
     limit 1
  `;
  return rows.length > 0;
}

export async function recordWeeklyDigest(input: {
  dateKey: string;
  orgCount: number;
  sentAt: Date;
}): Promise<void> {
  const db = sql();
  await db`
    insert into content_runway_alerts
      (canonical_org_id, channel, level, dedupe_key, payload, delivered, sent_at)
    values
      ('all', 'weekly_email', 'digest', ${`weekly:${input.dateKey}`},
       ${JSON.stringify({ orgCount: input.orgCount })}::jsonb,
       true, ${input.sentAt})
    on conflict (dedupe_key) do nothing
  `;
}

export interface CdmxNowParts {
  dateKey: string;
  weekday: string;
  hour: number;
  label: string;
}

/** Partes de fecha/hora en CDMX sin depender del reloj del servidor. */
export function cdmxNowParts(now: Date = new Date()): CdmxNowParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const dateKey = `${get('year')}-${get('month')}-${get('day')}`;
  return {
    dateKey,
    weekday: get('weekday'),
    hour: Number(get('hour')),
    label: dateKey,
  };
}

export function shouldSendWeeklyDigest(now: Date = new Date()): boolean {
  const parts = cdmxNowParts(now);
  return parts.weekday === 'Mon' && parts.hour === 8;
}
