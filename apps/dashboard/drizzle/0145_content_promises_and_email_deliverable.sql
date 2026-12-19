-- 0145 · Promesa DM por pieza + entregable en consentimiento de email
--
-- Aditivo e idempotente. Permite que el webhook de Instagram resuelva el
-- entregable exacto de un post de Camino A (`SNARAI`) y que la secuencia de
-- email mande el entregable solicitado (D1–D8) en vez del dossier genérico.

alter table if exists content_publications
  add column if not exists promise_keyword text;

alter table if exists content_publications
  add column if not exists deliverable_code varchar(8);

alter table if exists email_consents
  add column if not exists deliverable_code varchar(8);

alter table if exists email_consents
  add column if not exists keyword varchar(64);

create index if not exists content_publications_media_id_idx
  on content_publications (media_id)
  where media_id is not null;
