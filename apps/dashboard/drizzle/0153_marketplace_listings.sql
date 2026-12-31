-- Agora Marketplace: fichas curadas (sólo PUBLISHED salen al público).
create table if not exists marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  project_id integer references projects(id) on delete set null,
  canonical_org_id text not null,
  tenant_slug text not null,
  slug text not null unique,
  title text not null,
  tagline text,
  description text not null,
  category text not null default 'OTHER',
  icon_url text,
  cover_url text,
  screenshots jsonb not null default '[]'::jsonb,
  platforms jsonb not null default '[]'::jsonb,
  links jsonb not null default '{}'::jsonb,
  cta jsonb not null default '{}'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  status text not null default 'DRAFT',
  version integer not null default 1,
  submitted_by text,
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists marketplace_listings_status_idx on marketplace_listings (status, featured);
create index if not exists marketplace_listings_tenant_idx on marketplace_listings (tenant_slug);

-- Phase 0: único listing público = S'Narai. Demos/test/pandoras quedan fuera
-- porque el catálogo público ya no lee `projects` directamente.
insert into marketplace_listings (
  project_id, canonical_org_id, tenant_slug, slug, title, tagline, description,
  category, icon_url, cover_url, platforms, links, cta, status, version,
  submitted_by, approved_by, approved_at
)
select
  p.id,
  p.organization_id::text,
  p.slug,
  p.slug,
  p.title,
  p.tagline,
  p.description,
  'RWA_REAL_ESTATE',
  p.logo_url,
  p.cover_photo_url,
  '["web"]'::jsonb,
  jsonb_build_object('web', p.website),
  '{"label":"Visitar Portal","mode":"OPEN_APP"}'::jsonb,
  'PUBLISHED',
  1,
  'seed:phase0',
  'marco (instrucción 31 dic 2026)',
  now()
from projects p
where p.slug = 'snarai'
on conflict (slug) do nothing;
