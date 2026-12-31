-- Ledger unificado de acciones gobernadas (propuesta → autorización → ejecución → resultado).
create table if not exists hermes_action_ledger (
  id uuid primary key default gen_random_uuid(),
  canonical_org_id text not null,
  action_type text not null,
  capability text not null,
  resource_scope text,
  proposed_by text,
  proposal jsonb not null default '{}'::jsonb,
  status text not null default 'PROPOSED',
  approved_by text,
  approved_at timestamptz,
  executed_at timestamptz,
  result jsonb,
  correlation_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hermes_action_ledger_org_status_idx
  on hermes_action_ledger (canonical_org_id, status, created_at);
create index if not exists hermes_action_ledger_correlation_idx
  on hermes_action_ledger (correlation_id);
