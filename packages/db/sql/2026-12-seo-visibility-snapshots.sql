-- Snapshots semanales de visibilidad SEO/AEO/GEO/AIO por organización (uso interno SMAV).
create table if not exists seo_visibility_snapshots (
  id                varchar(64) primary key,
  organization_slug varchar(128) not null,
  run_key           varchar(32) not null,
  summary           jsonb not null default '{}'::jsonb,
  results           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists seo_visibility_snapshots_org_run_unique
  on seo_visibility_snapshots (organization_slug, run_key);
create index if not exists seo_visibility_snapshots_org_created_idx
  on seo_visibility_snapshots (organization_slug, created_at desc);
