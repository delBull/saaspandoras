-- Passkeys: vínculo con cuenta canónica, vínculo con portal de tenant y
-- host/rpId donde se enroló cada passkey (admin/dash/nexus son credenciales
-- WebAuthn distintas por subdominio). Aditiva e idempotente.
create table if not exists passkey_identity_links (
  id             uuid primary key default gen_random_uuid(),
  passkey_wallet varchar(42) not null unique,
  user_id        varchar(255) not null references users(id) on delete cascade,
  rp_domain      varchar(255),
  created_at     timestamptz not null default now(),
  revoked_at     timestamptz
);
alter table passkey_identity_links add column if not exists rp_domain varchar(255);
create index if not exists passkey_identity_links_user_idx on passkey_identity_links(user_id);

create table if not exists portal_passkey_links (
  id                  uuid primary key default gen_random_uuid(),
  wallet_address      varchar(42) not null unique,
  installed_product_id varchar(120) not null,
  project_id          integer not null,
  product             varchar(50) not null default 'HERMES',
  created_at          timestamptz not null default now(),
  revoked_at          timestamptz
);
create index if not exists portal_passkey_links_project_idx on portal_passkey_links(project_id);
