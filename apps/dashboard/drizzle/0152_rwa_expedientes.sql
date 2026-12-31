-- Expediente RWA estructurado (checklist: activo/titular, derechos, gobernanza, evidencia, salida).
create table if not exists rwa_expedientes (
  id uuid primary key default gen_random_uuid(),
  canonical_org_id text not null default 'pandoras',
  project_slug text,
  title text not null,
  status text not null default 'DRAFT',
  sections jsonb not null default '{}'::jsonb,
  missing jsonb not null default '[]'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rwa_expedientes_org_updated_idx on rwa_expedientes (canonical_org_id, updated_at desc);
