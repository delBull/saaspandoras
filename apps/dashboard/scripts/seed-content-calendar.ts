/**
 * Genera el SQL del calendario editorial a partir del plan en código.
 *
 * Uso:
 *   bun scripts/seed-content-calendar.ts > /tmp/calendar.sql
 *   psql "$DATABASE_URL" -f /tmp/calendar.sql
 *
 * Por tenant:
 *   bun scripts/seed-content-calendar.ts --tenant=snarai > /tmp/snarai.sql
 *   bun scripts/seed-content-calendar.ts --tenant=pandoras > /tmp/pandoras.sql
 *   bun scripts/seed-content-calendar.ts --tenant=all > /tmp/all.sql
 *
 * Idempotente: upsert por (calendar_key, channel, format, day_index).
 */
import {SNARAI_CALENDAR, SNARAI_CALENDAR_META} from '../src/lib/content/snarai-calendar';
import {PANDORAS_CALENDAR, PANDORAS_CALENDAR_META} from '../src/lib/content/pandoras-calendar';
import {SNARAI_FOUNDER_CALENDAR, SNARAI_FOUNDER_CALENDAR_META} from '../src/lib/content/snarai-founder-calendar';
import {SNARAI_PARALELO_CALENDAR, SNARAI_PARALELO_CALENDAR_META} from '../src/lib/content/snarai-paralelo-calendar';

const q = (value: string) => `'${value.replace(/'/g, "''")}'`;
const n = (value: number | undefined | null) => (value === null || value === undefined ? 'NULL' : String(value));

/**
 * Qué necesita cada formato y cada plataforma al publicar. Es la parte que
 * decide si hay involucramiento humano (elegir audio de IG, recortar, aprobar).
 */
const publishConfig = (item: (typeof SNARAI_CALENDAR)[number]) => {
  const base = {
    instagram: {
      audio: item.format === 'reel' || item.format === 'story' ? 'own' : 'trending',
      human_steps:
        item.format === 'story'
          ? ['elegir sticker de enlace si aplica', 'responder DMs']
          : item.format === 'reel'
            ? ['elegir portada (cover numerado)', 'publicar en el horario', 'responder comentarios con SNARAI']
            : ['elegir audio en la app', 'ordenar slides', 'publicar'],
    },
    whatsapp: {mode: 'status', human_steps: ['subir el clip al estado']},
    x: {mode: 'clip', human_steps: ['recortar 15 s', 'publicar manual']},
    discord: {mode: 'clip', human_steps: ['publicar en #s-narai-avance']},
    style: {track: 'A', palette: 'verde-noche', voice: 'marto'},
  };
  return JSON.stringify(base);
};

/**
 * Config de publicación de Pandora's: incluye la línea, vertical y la
 * atribución (link + UTM) de cada pieza para que Growth OS/CRM pueda medir
 * Hermes vs Growth vs RWA sin inferir nada.
 */
const pandoraPublishConfig = (item: (typeof PANDORAS_CALENDAR)[number]) => {
  const channelConfig: Record<string, unknown> = {
    linkedin: {
      mode: 'manual',
      human_steps: ['publicar desde el perfil personal', 'responder comentarios la primera hora'],
    },
    instagram: {
      mode: item.format === 'story' ? 'story' : 'post',
      audio: item.format === 'story' ? 'own' : 'trending',
      human_steps:
        item.format === 'story'
          ? ['elegir sticker de enlace si aplica', 'responder DMs']
          : ['elegir portada', 'publicar en el horario', 'responder comentarios'],
    },
    x: {
      mode: 'manual',
      human_steps: ['publicar el hilo o la ficha', 'responder respuestas'],
    },
  };
  const base: Record<string, unknown> = {
    [item.channel]: channelConfig[item.channel] ?? {mode: 'manual', human_steps: []},
    attribution: {
      vertical: item.vertical,
      line: item.line,
      link: item.link,
      utm: item.utm,
      ctaTarget: item.ctaTarget ?? 'link',
    },
  };
  return JSON.stringify(base);
};

type TenantKey = 'snarai' | 'pandoras' | 'snarai-fundadora' | 'snarai-paralelo';

const paraleloPublishConfig = (item: (typeof SNARAI_PARALELO_CALENDAR)[number]) =>
  JSON.stringify({
    instagram: {
      mode: 'post',
      human_steps: ['publicar en el horario planificado', 'responder comentarios con la keyword'],
    },
    attribution: {
      keyword: item.keyword,
      link: item.link,
      utm: item.utm,
      landing: item.link.split('?')[0],
    },
    style: {
      track: item.style,
      pairId: item.pairId,
      palette: item.template,
      voice: item.voice,
      template: item.template,
      planned_time_cdmx: item.plannedTimeCdmx,
      experiment: 'snarai-paralelo-2027',
    },
  });

const founderPublishConfig = (item: (typeof SNARAI_FOUNDER_CALENDAR)[number]) =>
  JSON.stringify({
    [item.channel]: {
      mode: item.format === 'story' ? 'story' : 'post',
      human_steps:
        item.channel === 'whatsapp'
          ? ['publicar en el estado de WhatsApp', 'responder respuestas']
          : item.format === 'story'
            ? ['elegir sticker de enlace si aplica', 'responder DMs']
            : ['publicar en el horario', 'responder comentarios con la keyword'],
    },
    attribution: {
      keyword: item.keyword,
      link: item.link,
      utm: item.utm,
      landing: 'https://snarai.aztecaz.xyz/fundador',
    },
    style: {
      track: 'A',
      palette: 'verde-noche',
      voice: 'marto',
      template: 'founder-kit',
    },
  });

function buildRows(tenant: TenantKey): { meta: typeof SNARAI_CALENDAR_META | typeof PANDORAS_CALENDAR_META | typeof SNARAI_FOUNDER_CALENDAR_META | typeof SNARAI_PARALELO_CALENDAR_META; rows: string[] } {
  if (tenant === 'snarai-paralelo') {
    const META = SNARAI_PARALELO_CALENDAR_META;
    const rows = SNARAI_PARALELO_CALENDAR.map((item) => {
      const beats = item.beats ? `${q(JSON.stringify(item.beats))}::jsonb` : 'NULL';
      return `(
  ${q(META.organizationId)}, ${n(META.projectId)}, ${q(META.key)}, ${n(item.day)},
  ${q(item.date)}::date, ${q(item.channel)}, ${q(item.format)}, ${q(item.seriesNo ?? '')},
  ${q(item.title)}, ${q(item.hook)}, ${q(item.mechanic)}, ${q(item.status)},
  ${n(item.durationSeconds)}, ${q(item.coverVariant ?? '')}, ${beats},
  ${item.produce ? 'true' : 'false'}, ${q(paraleloPublishConfig(item))}::jsonb
)`;
    });
    return {meta: META, rows};
  }

  if (tenant === 'snarai-fundadora') {
    const META = SNARAI_FOUNDER_CALENDAR_META;
    const rows = SNARAI_FOUNDER_CALENDAR.map((item) => {
      const beats = item.beats ? `${q(JSON.stringify(item.beats))}::jsonb` : 'NULL';
      return `(
  ${q(META.organizationId)}, ${n(META.projectId)}, ${q(META.key)}, ${n(item.day)},
  ${q(item.date)}::date, ${q(item.channel)}, ${q(item.format)}, ${q(item.seriesNo ?? '')},
  ${q(item.title)}, ${q(item.hook)}, ${q(item.mechanic)}, ${q(item.status)},
  ${n(item.durationSeconds)}, ${q(item.coverVariant ?? '')}, ${beats},
  ${item.produce ? 'true' : 'false'}, ${q(founderPublishConfig(item))}::jsonb
)`;
    });
    return {meta: META, rows};
  }

  if (tenant === 'pandoras') {
    const META = PANDORAS_CALENDAR_META;
    const rows = PANDORAS_CALENDAR.map((item) => {
      const beats = item.beats ? `${q(JSON.stringify(item.beats))}::jsonb` : 'NULL';
      return `(
  ${q(META.organizationId)}, ${n(META.projectId)}, ${q(META.key)}, ${n(item.day)},
  ${q(item.date)}::date, ${q(item.channel)}, ${q(item.format)}, ${q(item.seriesNo ?? '')},
  ${q(item.title)}, ${q(item.hook)}, ${q(item.mechanic)}, ${q(item.status)},
  ${n(item.durationSeconds)}, ${q(item.coverVariant ?? '')}, ${beats},
  ${item.produce ? 'true' : 'false'}, ${q(pandoraPublishConfig(item))}::jsonb
)`;
    });
    return {meta: META, rows};
  }

  const META = SNARAI_CALENDAR_META;
  const rows = SNARAI_CALENDAR.map((item) => {
    const beats = item.beats ? `${q(JSON.stringify(item.beats))}::jsonb` : 'NULL';
    return `(
  ${q(META.organizationId)}, ${n(META.projectId)}, ${q(META.key)}, ${n(item.day)},
  ${q(item.date)}::date, ${q(item.channel)}, ${q(item.format)}, ${q(item.seriesNo ?? '')},
  ${q(item.title)}, ${q(item.hook)}, ${q(item.mechanic)}, ${q(item.status)},
  ${n(item.durationSeconds)}, ${q(item.coverVariant ?? '')}, ${beats},
  ${item.produce ? 'true' : 'false'}, ${q(publishConfig(item))}::jsonb
)`;
  });
  return {meta: META, rows};
}

function renderTenantSql(tenant: TenantKey): string {
  const {meta, rows} = buildRows(tenant);
  const wantedKeys =
    tenant === 'snarai'
      ? SNARAI_CALENDAR.map((item) => `(${n(item.day)}, ${q(item.channel)}, ${q(item.format)})`).join(', ')
      : '';
  const cleanup =
    tenant === 'snarai'
      ? `delete from content_calendar_items t
where t.calendar_key = 'snarai-2026-12'
  and not exists (
    select 1 from (values ${wantedKeys}) as w(day_index, channel, format)
    where w.day_index = t.day_index and w.channel = t.channel and w.format = t.format
  );

`
      : '';
  return `${cleanup}-- ${meta.name}
insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format,
   series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
values
${rows.join(',\n')}
on conflict (calendar_key, channel, format, day_index) do update set
  organization_id = excluded.organization_id,
  project_id = excluded.project_id,
  scheduled_for = excluded.scheduled_for,
  series_no = excluded.series_no,
  title = excluded.title,
  hook = excluded.hook,
  mechanic = excluded.mechanic,
  status = excluded.status,
  duration_seconds = excluded.duration_seconds,
  cover_variant = excluded.cover_variant,
  beats = excluded.beats,
  is_produced = excluded.is_produced,
  publish_config = excluded.publish_config,
  updated_at = now();

select '${meta.key}' as calendar_key, format, count(*), sum(case when is_produced then 1 else 0 end) as a_producir
from content_calendar_items where calendar_key = ${q(meta.key)} group by 1, 2 order by 2;
`;
}

const tenantArg = process.argv.find((arg) => arg.startsWith('--tenant='))?.split('=')[1]?.toLowerCase();
const tenants: TenantKey[] =
  tenantArg === 'all'
    ? ['snarai', 'pandoras', 'snarai-fundadora', 'snarai-paralelo']
    : tenantArg === 'pandoras'
      ? ['pandoras']
      : tenantArg === 'snarai-fundadora'
        ? ['snarai-fundadora']
        : tenantArg === 'snarai-paralelo'
          ? ['snarai-paralelo']
          : ['snarai'];

for (const tenant of tenants) {
  console.log(renderTenantSql(tenant));
}
