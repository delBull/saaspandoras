-- 0146 · Cola de correos de onboarding de cliente (bienvenida + cuestionario)
--
-- Aditivo e idempotente. Registra el correo de bienvenida (inmediato) y el
-- segundo correo con el cuestionario (programado) tras aceptar una propuesta
-- en el Deal Room. Un cron drena los pendientes; no depende de una sesión
-- abierta del operador.

create table if not exists client_onboarding_emails (
  id uuid primary key default gen_random_uuid(),
  room_id uuid,
  deal_public_id text not null,
  client_id text,
  recipient_email text not null,
  recipient_name text,
  company text,
  kind text not null check (kind in ('welcome', 'questionnaire')),
  due_at timestamptz not null,
  sent_at timestamptz,
  provider_id text,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  error text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (deal_public_id, recipient_email, kind)
);

create index if not exists client_onboarding_emails_due_idx
  on client_onboarding_emails (status, due_at);
