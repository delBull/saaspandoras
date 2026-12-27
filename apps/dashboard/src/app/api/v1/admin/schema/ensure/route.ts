import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { isOperator } from "@/lib/integrations/x-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/v1/admin/schema/ensure
 *
 * Aplica el esquema aditivo de contenido, métricas y email en la base que usa
 * la app. Todo es `create table if not exists`: no borra ni altera nada.
 *
 * Existe porque el despliegue y la migración apuntaban a bases distintas
 * (dos ramas de Neon con el mismo nombre). Cuando se unifique, esta ruta se
 * retira y queda sólo `packages/db/sql/2026-12-content.sql`.
 */
const STATEMENTS = [
  `create table if not exists content_settings (
     canonical_org_id text primary key,
     timezone text not null default 'America/Mexico_City',
     publish_hour int not null default 20,
     reels_per_week int not null default 3,
     updated_at timestamptz default now())`,
  `create table if not exists content_publications (
     id uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     series text not null,
     title text not null,
     kind text not null check (kind in ('reel','carousel','story')),
     scheduled_at timestamptz not null,
     status text not null default 'pending' check (status in ('pending','publishing','published','failed','skipped')),
     locked_until timestamptz,
     attempts int not null default 0,
     media_urls jsonb not null default '[]',
     cover_url text,
     caption text,
     ig_audio text,
     ig_audio_confirmed_at timestamptz,
     approved boolean not null default false,
     approved_by text,
     approved_at timestamptz,
     media_id text,
     permalink text,
     published_at timestamptz,
     error text,
     created_at timestamptz default now(),
     updated_at timestamptz default now(),
     unique (canonical_org_id, series))`,
  `create index if not exists content_publications_due on content_publications (status, scheduled_at)`,
  `create index if not exists content_publications_org on content_publications (canonical_org_id, scheduled_at desc)`,
  `alter table content_publications add column if not exists promise_keyword text`,
  `alter table content_publications add column if not exists deliverable_code varchar(8)`,
  `create index if not exists content_publications_media_id_idx on content_publications (media_id) where media_id is not null`,
  `create table if not exists content_metrics (
     id bigserial primary key,
     publication_id uuid not null references content_publications(id) on delete cascade,
     window_hours int not null check (window_hours in (24,72,168)),
     reach int, impressions int, saves int, shares int, comments int,
     profile_visits int, follows int, dm_started int, leads_created int,
     retention_pct numeric(5,2), raw jsonb,
     captured_at timestamptz not null default now(),
     unique (publication_id, window_hours))`,
  // Aditivas: métricas que la Graph API sí entrega y que la tabla no guardaba.
  // Cada `add column if not exists` es idempotente, así que este bloque corre
  // seguro sobre bases ya creadas.
  `alter table content_metrics add column if not exists views int`,
  `alter table content_metrics add column if not exists likes int`,
  `alter table content_metrics add column if not exists replies int`,
  `alter table content_metrics add column if not exists navigation int`,
  `alter table content_metrics add column if not exists reels_skip_rate numeric(5,2)`,
  `alter table content_metrics add column if not exists avg_watch_time_ms int`,
  `alter table content_metrics add column if not exists video_view_total_time_ms int`,
  `alter table content_metrics add column if not exists duration_ms int`,
  `alter table content_metrics add column if not exists metric_gaps jsonb`,
  `create table if not exists content_decisions (
     id bigserial primary key,
     publication_id uuid not null references content_publications(id) on delete cascade,
     signal text not null check (signal in ('reach','saves','shares','retention','comments','dm')),
     value numeric, threshold numeric,
     action text not null check (action in ('repost','carousel','scene','kill_hook','none')),
     reason text, taken_by text not null default 'system',
     taken_at timestamptz default now())`,
  `create table if not exists reposts (
     id bigserial primary key,
     source_media_id text not null,
     publication_id uuid references content_publications(id),
     created_at timestamptz default now(),
     unique (source_media_id, publication_id))`,
  `create table if not exists email_consents (
     id uuid primary key default gen_random_uuid(),
     canonical_org_id text not null,
     email text not null,
     source text not null check (source in ('instagram_dm','web','manual','portal','telegram','whatsapp','landing_hermes','landing_growth','landing_rwa','landing_invest') or source like 'telegram:%' or source like 'whatsapp:%'),
     granted_at timestamptz not null default now(),
     revoked_at timestamptz,
     ip inet, user_agent text,
     unique (canonical_org_id, email))`,
  `create table if not exists email_sends (
     id bigserial primary key,
     consent_id uuid not null references email_consents(id) on delete cascade,
     sequence text not null check (sequence in ('base','trigger','special')),
     step text not null, template_id text not null,
     scheduled_at timestamptz, sent_at timestamptz, provider_id text,
     status text not null default 'pending' check (status in ('pending','sent','failed','skipped')),
     error text,
     unique (consent_id, sequence, step))`,
  `alter table email_consents add column if not exists deliverable_code varchar(8)`,
  `alter table email_consents add column if not exists keyword varchar(64)`,
  `create index if not exists email_sends_due on email_sends (status, scheduled_at)`,
  // Planner migrado a content_calendar_items (misma migración que drizzle/0147).
  `alter table content_calendar_items add column if not exists account varchar(160)`,
  `alter table content_calendar_items add column if not exists lane varchar(32)`,
  `alter table content_calendar_items add column if not exists pillar varchar(160)`,
  `alter table content_calendar_items add column if not exists season varchar(200)`,
  `alter table content_calendar_items add column if not exists copy text`,
  `alter table content_calendar_items add column if not exists url text`,
  `alter table content_calendar_items add column if not exists notes text`,
  `alter table content_calendar_items add column if not exists media jsonb`,
  `alter table content_calendar_items add column if not exists source varchar(64)`,
  `alter table content_calendar_items add column if not exists external_id varchar(160)`,
  `alter table content_calendar_items alter column scheduled_for drop not null`,
  `create unique index if not exists content_calendar_items_org_external_idx on content_calendar_items (organization_id, external_id)`,
  `create index if not exists content_calendar_items_org_source_idx on content_calendar_items (organization_id, source)`,
];

let done: Promise<void> | null = null;

export async function POST(req: NextRequest) {
  if (!(await isOperator(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url =
    process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ ok: false, error: "sin DATABASE_URL" }, { status: 500 });

  const sql = postgres(url, { ssl: "require", max: 1, idle_timeout: 10 });
  const applied: string[] = [];
  try {
    for (const statement of STATEMENTS) {
      await sql.unsafe(statement);
      applied.push(statement.split("(")[0]!.trim());
    }
    const rows = await sql<{ count: number }[]>`
      select count(*)::int as count from information_schema.tables
      where table_schema = 'public'
        and table_name in ('content_publications','content_metrics','content_decisions','reposts','email_consents','email_sends','content_settings')
    `;
    const count = rows[0]?.count ?? 0;
    return NextResponse.json({ ok: true, applied: applied.length, tables_present: count });
  } catch (err) {
    const message = err instanceof Error ? err.message : "error";
    return NextResponse.json({ ok: false, error: message, applied: applied.length }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
