-- Agora Marketplace: analítica anónima de eventos (view / click / lead).
-- Aditiva; no toca datos existentes. Sin PII.
create table if not exists marketplace_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references marketplace_listings(id) on delete cascade,
  listing_slug text not null,
  event_type text not null,
  channel text not null default 'web',
  target text,
  path text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists marketplace_events_listing_idx
  on marketplace_events (listing_id, event_type, created_at);

create index if not exists marketplace_events_created_idx
  on marketplace_events (created_at);
