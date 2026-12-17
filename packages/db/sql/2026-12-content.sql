-- Contenido, métricas y email — S'Narai y tenants
-- Fecha: 2026-12-06
--
-- NO APLICADA. Se corre cuando se autorice el deploy, en una sola transacción:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f packages/db/sql/2026-12-content.sql
--
-- Depende de: nada. Sólo crea. No toca tablas existentes.

begin;

create table if not exists content_settings (
  canonical_org_id text primary key,
  timezone         text not null default 'America/Mexico_City',
  publish_hour     int  not null default 20,
  reels_per_week   int  not null default 3,
  updated_at       timestamptz default now()
);

create table if not exists content_publications (
  id                uuid primary key default gen_random_uuid(),
  canonical_org_id  text not null,
  series            text not null,
  title             text not null,
  kind              text not null check (kind in ('reel','carousel','story')),
  scheduled_at      timestamptz not null,
  status            text not null default 'pending'
                    check (status in ('pending','publishing','published','failed','skipped')),
  locked_until      timestamptz,
  attempts          int not null default 0,
  media_urls        jsonb not null default '[]',
  cover_url         text,
  caption           text,
  ig_audio          text,
  ig_audio_confirmed_at timestamptz,
  approved          boolean not null default false,
  approved_by       text,
  approved_at       timestamptz,
  media_id          text,
  permalink         text,
  published_at      timestamptz,
  error             text,
  created_at        timestamptz default now(),
  updated_at        timestamptz default now(),
  unique (canonical_org_id, series)
);

create index if not exists content_publications_due
  on content_publications (status, scheduled_at);
create index if not exists content_publications_org
  on content_publications (canonical_org_id, scheduled_at desc);

create table if not exists content_metrics (
  id             bigserial primary key,
  publication_id uuid not null references content_publications(id) on delete cascade,
  window_hours   int  not null check (window_hours in (24,72,168)),
  reach          int,
  impressions    int,
  saves          int,
  shares         int,
  comments       int,
  profile_visits int,
  follows        int,
  dm_started     int,
  leads_created  int,
  retention_pct  numeric(5,2),
  raw            jsonb,
  captured_at    timestamptz not null default now(),
  unique (publication_id, window_hours)
);

create table if not exists content_decisions (
  id             bigserial primary key,
  publication_id uuid not null references content_publications(id) on delete cascade,
  signal         text not null check (signal in ('reach','saves','shares','retention','comments','dm')),
  value          numeric,
  threshold      numeric,
  action         text not null check (action in ('repost','carousel','scene','kill_hook','none')),
  reason         text,
  taken_by       text not null default 'system',
  taken_at       timestamptz default now()
);

create table if not exists reposts (
  id              bigserial primary key,
  source_media_id text not null,
  publication_id  uuid references content_publications(id),
  created_at      timestamptz default now(),
  unique (source_media_id, publication_id)
);

-- Email: consentimiento y envíos
create table if not exists email_consents (
  id               uuid primary key default gen_random_uuid(),
  canonical_org_id text not null,
  email            text not null,
  source           text not null check (
    source in ('instagram_dm','web','manual','portal','telegram','whatsapp','landing_hermes','landing_growth','landing_rwa')
    or source like 'telegram:%'
    or source like 'whatsapp:%'
  ),
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  ip               inet,
  user_agent       text,
  unique (canonical_org_id, email)
);

create table if not exists email_sends (
  id            bigserial primary key,
  consent_id    uuid not null references email_consents(id) on delete cascade,
  sequence      text not null check (sequence in ('base','trigger','special')),
  step          text not null,
  template_id   text not null,
  scheduled_at  timestamptz,
  sent_at       timestamptz,
  provider_id   text,
  status        text not null default 'pending'
                check (status in ('pending','sent','failed','skipped')),
  error         text,
  unique (consent_id, sequence, step)
);

create index if not exists email_sends_due on email_sends (status, scheduled_at);

commit;

-- Integraciones: tokens OAuth cifrados por organización
create table if not exists integration_credentials (
  id               uuid primary key default gen_random_uuid(),
  canonical_org_id text not null,
  provider         text not null,
  account_handle   text,
  account_id       text,
  access_token     text not null,
  refresh_token    text,
  scopes           text,
  expires_at       timestamptz,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),
  unique (canonical_org_id, provider)
);
