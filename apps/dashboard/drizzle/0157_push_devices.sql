-- Agora app: tokens de push notifications (Expo/APNs/FCM) vinculados a la
-- sesión verificada del usuario Core. Aditiva; no toca datos existentes.
create table if not exists push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id varchar(255) not null references users(id) on delete cascade,
  wallet_address varchar(42) not null,
  platform varchar(20) not null default 'ios',
  token text not null unique,
  device_id varchar(255),
  app_version varchar(50),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_devices_user_idx on push_devices (user_id);
create index if not exists push_devices_wallet_idx on push_devices (wallet_address);
