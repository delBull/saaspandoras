-- SMAV Pandora's — diagnóstico por tenant (un registro por organización).
create table if not exists smav_engagements (
  id                varchar(64) primary key,
  organization_slug varchar(128) not null,
  status            varchar(32) not null default 'INTAKE_RECEIVED',
  intake            jsonb not null default '{}'::jsonb,
  data_requests     jsonb not null default '[]'::jsonb,
  data_submissions  jsonb not null default '[]'::jsonb,
  results           jsonb,
  internal_state    jsonb not null default '{}'::jsonb,
  activity          jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists smav_engagements_org_unique on smav_engagements (organization_slug);
create index if not exists smav_engagements_org_updated_idx on smav_engagements (organization_slug, updated_at desc);
