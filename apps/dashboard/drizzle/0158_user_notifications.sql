-- Agora/Pandora's: bandeja de notificaciones in-app por usuario Core.
-- Aditiva; no toca datos existentes. El push se deriva de la misma fila.
create table if not exists user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id varchar(255) not null references users(id) on delete cascade,
  wallet_address varchar(42) not null,
  category varchar(32) not null,
  type varchar(64) not null,
  title varchar(160) not null,
  body text not null,
  deep_link varchar(500),
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  dedupe_key varchar(255),
  created_at timestamptz not null default now()
);

create index if not exists user_notifications_user_created_idx on user_notifications (user_id, created_at desc);
create index if not exists user_notifications_user_unread_idx on user_notifications (user_id, read_at);
create unique index if not exists user_notifications_user_dedupe_idx on user_notifications (user_id, dedupe_key);
