-- ════════════════════════════════════════════════════════════════════════════════
-- 0144 · Sala de espera de Sovereign Meet
--
-- El invitado espera en el portal y el host ve su solicitud dentro de la sala
-- para admitirlo o rechazarlo. Aditivo: una tabla nueva, ningún alter sobre
-- tablas existentes, ningún enum nuevo (status va con check).
--
-- El runtime también crea esta tabla (lib/meet/lobby.ts, ensureMeetingLobbySchema)
-- con las MISMAS definiciones para no depender de que la migración se haya corrido.
-- Si cambias una, cambia la otra: create table if not exists no reconcilia columnas.
-- Idempotente: se puede correr más de una vez sin efecto adicional.
-- ════════════════════════════════════════════════════════════════════════════════

create table if not exists meeting_lobby_entries (
  id             uuid primary key default gen_random_uuid(),
  meeting_id     text not null references meetings(id) on delete cascade,
  participant_id text,
  identity       text not null,
  display_name   text,
  status         varchar(16) not null default 'waiting'
                 check (status in ('waiting','admitted','denied','left')),
  requested_at   timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  decided_at     timestamptz,
  decided_by     text
);

create unique index if not exists meeting_lobby_entries_meeting_identity_idx
  on meeting_lobby_entries (meeting_id, identity);

create index if not exists meeting_lobby_entries_meeting_status_idx
  on meeting_lobby_entries (meeting_id, status, requested_at);
