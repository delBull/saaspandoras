/**
 * Migra el planner local (`scripts/local/content-studio/data/planner.json`) a
 * `content_calendar_items` para que el Content Hub online tenga una sola
 * fuente de verdad.
 *
 * Uso (desde apps/dashboard):
 *   bun --env-file=../../.env.local scripts/seed-planner-to-calendar.ts
 *
 * Idempotente: upsert por (organization_id, external_id).
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

type PlannerItem = {
  id: string;
  platform: string;
  account?: string;
  lane?: string;
  title: string;
  copy?: string;
  pillar?: string;
  season?: string;
  status?: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  url?: string | null;
  notes?: string;
  media?: unknown;
  isNew?: boolean;
  newReason?: string;
};

const PLANNER_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../scripts/local/content-studio/data/planner.json',
);

const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
if (!url) {
  console.error('NOT_CONFIGURED: falta DATABASE_URL');
  process.exit(1);
}

const planner = JSON.parse(readFileSync(PLANNER_PATH, 'utf8')) as { items?: PlannerItem[] };
const items = Array.isArray(planner.items) ? planner.items : [];

const STATUS_MAP: Record<string, string> = {
  draft: 'DRAFT',
  idea: 'IDEA',
  approved: 'APPROVED',
  published: 'PUBLISHED',
  failed: 'FAILED',
  skipped: 'SKIPPED',
};

function orgFor(item: PlannerItem): 'pandoras' | 'snarai' {
  const account = String(item.account ?? '');
  if (item.lane === 'tenant' || /S'Narai/i.test(account)) return 'snarai';
  return 'pandoras';
}

function formatFor(item: PlannerItem): string {
  if (item.platform === 'instagram') return 'static';
  if (item.platform === 'design') return 'static';
  return 'post';
}

const sql = postgres(url, { ssl: /localhost|127\.0\.0\.1/.test(url) ? false : 'require', max: 1 });

try {
  const projects = await sql<Array<{ id: number; slug: string }>>`
    select id, slug from projects where slug in ('pandoras','snarai')
  `;
  const projectIds = new Map(projects.map((row) => [row.slug, row.id]));

  const counters = new Map<string, number>();
  let upserted = 0;

  for (const item of items) {
    const org = orgFor(item);
    const index = (counters.get(org) ?? 0) + 1;
    counters.set(org, index);
    const scheduledFor = item.scheduledAt ? item.scheduledAt.slice(0, 10) : null;
    const status = STATUS_MAP[String(item.status ?? 'draft').toLowerCase()] ?? 'DRAFT';
    const media = item.media == null ? null : JSON.stringify(item.media);
    const publishConfig = JSON.stringify({
      planner: {
        isNew: Boolean(item.isNew),
        newReason: item.newReason ?? null,
        platform: item.platform,
      },
    });

    await sql`
      insert into content_calendar_items
        (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format,
         series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats,
         is_produced, publish_config, account, lane, pillar, season, copy, url, notes, media,
         source, external_id)
      values
        (${org}, ${projectIds.get(org) ?? null}, ${`planner-${org}`}, ${index},
         ${scheduledFor}::date, ${item.platform}, ${formatFor(item)}, null, ${item.title},
         null, 'none', ${status}, null, null, null, ${status === 'PUBLISHED'},
         ${publishConfig}::jsonb, ${item.account ?? null}, ${item.lane ?? null},
         ${item.pillar ?? null}, ${item.season ?? null}, ${item.copy ?? null},
         ${item.url ?? null}, ${item.notes ?? null},
         ${media == null ? null : media}::jsonb, 'planner', ${item.id})
      on conflict (organization_id, external_id) do update set
        project_id = excluded.project_id,
        calendar_key = excluded.calendar_key,
        day_index = excluded.day_index,
        scheduled_for = excluded.scheduled_for,
        channel = excluded.channel,
        format = excluded.format,
        title = excluded.title,
        status = excluded.status,
        is_produced = excluded.is_produced,
        publish_config = excluded.publish_config,
        account = excluded.account,
        lane = excluded.lane,
        pillar = excluded.pillar,
        season = excluded.season,
        copy = excluded.copy,
        url = excluded.url,
        notes = excluded.notes,
        media = excluded.media,
        source = 'planner',
        updated_at = now()
    `;
    upserted += 1;
  }

  console.log(
    JSON.stringify({
      ok: true,
      source: PLANNER_PATH,
      items: items.length,
      upserted,
      byOrg: Object.fromEntries(counters),
    }),
  );
} finally {
  await sql.end({ timeout: 5 });
}
