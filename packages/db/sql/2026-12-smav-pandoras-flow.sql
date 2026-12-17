-- SMAV Pandora's — aprobación interna y mensajes visibles para el tenant.
alter table smav_engagements
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by varchar(200),
  add column if not exists messages jsonb not null default '[]'::jsonb;
