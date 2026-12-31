-- PBOX: ledger append-only idempotente + estados de claim para worker background.
-- No elimina ni reescribe datos existentes; sólo agrega columnas/tabla.
alter table pbox_claims add column if not exists error text;
alter table pbox_claims add column if not exists attempts integer not null default 0;
alter table pbox_claims add column if not exists submitted_at timestamptz;
alter table pbox_claims add column if not exists confirmed_at timestamptz;
alter table pbox_claims add column if not exists source varchar(40) not null default 'core';

create index if not exists pbox_claims_wallet_status_idx on pbox_claims (wallet_address, status, created_at);
create index if not exists pbox_claims_status_idx on pbox_claims (status, created_at);

create table if not exists pbox_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null,
  user_id varchar(255),
  entry_type text not null,
  amount integer not null,
  source text not null,
  reference text,
  idempotency_key text not null unique,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists pbox_ledger_entries_wallet_idx
  on pbox_ledger_entries (wallet_address, created_at);

-- Marketplace: toda ficha pertenece a un proyecto real (tenant) existente.
alter table marketplace_listings alter column project_id set not null;
