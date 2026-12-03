/**
 * Genera el SQL del calendario editorial a partir del plan en código.
 *
 * Uso:
 *   bun scripts/seed-content-calendar.ts > /tmp/calendar.sql
 *   psql "$DATABASE_URL" -f /tmp/calendar.sql
 *
 * Idempotente: upsert por (calendar_key, channel, format, day_index).
 */
import {SNARAI_CALENDAR, SNARAI_CALENDAR_META as META} from '../src/lib/content/snarai-calendar';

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
  };
  return JSON.stringify(base);
};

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

console.log(`-- S'Narai · ${META.name}
insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format,
   series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
values
${rows.join(',\n')}
on conflict (calendar_key, channel, format, day_index) do update set
  scheduled_for = excluded.scheduled_for,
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

select format, count(*), sum(case when is_produced then 1 else 0 end) as a_producir
from content_calendar_items where calendar_key = ${q(META.key)} group by 1 order by 1;
`);
