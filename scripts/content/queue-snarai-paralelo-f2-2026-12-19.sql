-- Camino paralelo dual · fase 2 (pares 9-18) · 25 ene - 4 mar 2027
-- Generado por snarai-studio/scripts/build_queue_sql_paralelo_f2.py
-- Las 20 piezas entran en HOLD: approved=false, status=pending.
begin;

-- Par 9 · PA09 · A · Lo que se revisa antes de firmar · 2027-01-25 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA09', 'Lo que se revisa antes de firmar', 'reel', '2027-01-25T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa09-final-gxqDxuxIjJmzkI5XQFr1Z3jrJ3toPQ.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa09-cover-lNdU8TxBPZzwVqk7cyZ2tI1ovkQOP7.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa09-cover-lNdU8TxBPZzwVqk7cyZ2tI1ovkQOP7.png', 'Antes de firmar se revisa: titularidad, contratos, planos, gobernanza y riesgos declarados por escrito. Nada se decide con una diapositiva; las condiciones se revisan en sesión con el equipo. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 17, date '2027-01-25', 'instagram', 'reel', 'PA09', 'Lo que se revisa antes de firmar', 'Antes de firmar, se revisa. No después', 'comment_keyword', 'DRAFT', 24, 'statement', '["Antes de firmar, se revisa. No después", "Antes de firmar se revisa el expediente completo", "Titularidad, contratos y planos", "Gobernanza: quién decide y cómo", "Riesgos declarados por escrito", "Las condiciones se revisan en sesión", "Comenta EXPEDIENTE y te mando la lista"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 9, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa09", "utm_term": "expediente"}, "link": "https://snarai.aztecaz.xyz/fundador/expediente?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa09&utm_term=expediente", "keyword": "EXPEDIENTE", "landing": "https://snarai.aztecaz.xyz/fundador/expediente"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA09'
);

-- Par 9 · PB09 · B · Lo que se revisa antes de firmar · 2027-01-27 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB09', 'Lo que se revisa antes de firmar', 'reel', '2027-01-27T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb09-final-VxwK4X50gax0wtQQqu9AV1ln6eWzEQ.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb09-cover-8h66pbpcRtDC9nWrS9xGcIQvodQ4FN.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb09-cover-8h66pbpcRtDC9nWrS9xGcIQvodQ4FN.png', 'Antes de firmar se revisa: titularidad, contratos, planos, gobernanza y riesgos declarados por escrito. Nada se decide con una diapositiva; las condiciones se revisan en sesión con el equipo. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 18, date '2027-01-27', 'instagram', 'reel', 'PB09', 'Lo que se revisa antes de firmar', 'Antes de firmar, se revisa. No después', 'comment_keyword', 'DRAFT', 24, 'statement', '["Antes de firmar, se revisa. No después", "Antes de firmar se revisa el expediente completo", "Titularidad, contratos y planos", "Gobernanza: quién decide y cómo", "Riesgos declarados por escrito", "Las condiciones se revisan en sesión", "Comenta EXPEDIENTE y te mando la lista"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 9, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb09", "utm_term": "expediente"}, "link": "https://snarai.aztecaz.xyz/fundador/expediente?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb09&utm_term=expediente", "keyword": "EXPEDIENTE", "landing": "https://snarai.aztecaz.xyz/fundador/expediente"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB09'
);

-- Par 10 · PA10 · A · Quién decide qué en el proyecto · 2027-01-29 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA10', 'Quién decide qué en el proyecto', 'reel', '2027-01-29T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa10-final-6TpyGTE81BVr6hVsP9ujahX35KU1JU.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa10-cover-ZdPiBljR9Z87GhD7q3NSv9EM517APN.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa10-cover-ZdPiBljR9Z87GhD7q3NSv9EM517APN.png', 'La pregunta no es quién manda: es quién decide qué y dónde está escrito. La gobernanza define reglas, responsables y documentos, y el equipo revisa contigo antes de cualquier decisión. Comenta PREGUNTA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PREGUNTA', 'D8', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 19, date '2027-01-29', 'instagram', 'reel', 'PA10', 'Quién decide qué en el proyecto', 'La pregunta no es quién manda. Es quién decide qué', 'comment_keyword', 'DRAFT', 24, 'statement', '["La pregunta no es quién manda. Es quién decide qué", "Gobernanza: reglas escritas, no acuerdos de pasillo", "Cada decisión tiene responsable y documento", "El equipo revisa contigo antes de cualquier decisión", "Si algo no está escrito, no está acordado", "Comenta PREGUNTA y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 10, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa10", "utm_term": "pregunta"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa10&utm_term=pregunta", "keyword": "PREGUNTA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA10'
);

-- Par 10 · PB10 · B · Quién decide qué en el proyecto · 2027-01-31 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB10', 'Quién decide qué en el proyecto', 'reel', '2027-01-31T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb10-final-tQThWO32v2aXqsyixKiRMBDW9RNHFl.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb10-cover-N6PK9hPF4Fdv3Ff3DSTymjfosYw1TJ.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb10-cover-N6PK9hPF4Fdv3Ff3DSTymjfosYw1TJ.png', 'La pregunta no es quién manda: es quién decide qué y dónde está escrito. La gobernanza define reglas, responsables y documentos, y el equipo revisa contigo antes de cualquier decisión. Comenta PREGUNTA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PREGUNTA', 'D8', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 20, date '2027-01-31', 'instagram', 'reel', 'PB10', 'Quién decide qué en el proyecto', 'La pregunta no es quién manda. Es quién decide qué', 'comment_keyword', 'DRAFT', 24, 'statement', '["La pregunta no es quién manda. Es quién decide qué", "Gobernanza: reglas escritas, no acuerdos de pasillo", "Cada decisión tiene responsable y documento", "El equipo revisa contigo antes de cualquier decisión", "Si algo no está escrito, no está acordado", "Comenta PREGUNTA y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 10, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb10", "utm_term": "pregunta"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb10&utm_term=pregunta", "keyword": "PREGUNTA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB10'
);

-- Par 11 · PA11 · A · El entorno también se documenta · 2027-02-02 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA11', 'El entorno también se documenta', 'reel', '2027-02-02T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa11-final-Ej7nEev9wdNThb5lYH5a1FqbOcjaiD.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa11-cover-S4JF8zV2AtNjJAOTvsZZUOBRpUhHpY.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa11-cover-S4JF8zV2AtNjJAOTvsZZUOBRpUhHpY.png', 'El proyecto no se explica solo: también su entorno. El plano es una referencia documentada, no una promesa, y lo que se puede verificar hoy está en el expediente. Las condiciones se revisan en sesión. Comenta PLANO y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PLANO', 'D5', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 21, date '2027-02-02', 'instagram', 'reel', 'PA11', 'El entorno también se documenta', 'El proyecto no se explica solo. También su entorno', 'comment_keyword', 'DRAFT', 24, 'statement', '["El proyecto no se explica solo. También su entorno", "El plano no es una promesa: es una referencia", "Se documenta el entorno, no solo el edificio", "Lo que se puede verificar hoy está en el expediente", "Las condiciones se revisan en sesión", "Comenta PLANO y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 11, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa11", "utm_term": "plano"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa11&utm_term=plano", "keyword": "PLANO", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA11'
);

-- Par 11 · PB11 · B · El entorno también se documenta · 2027-02-04 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB11', 'El entorno también se documenta', 'reel', '2027-02-04T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb11-final-ejpHtgWNevivuJXMDcASEfop68kXqn.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb11-cover-yE1WwRYnez5H6SfZrxqwPuSzzFmRzr.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb11-cover-yE1WwRYnez5H6SfZrxqwPuSzzFmRzr.png', 'El proyecto no se explica solo: también su entorno. El plano es una referencia documentada, no una promesa, y lo que se puede verificar hoy está en el expediente. Las condiciones se revisan en sesión. Comenta PLANO y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PLANO', 'D5', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 22, date '2027-02-04', 'instagram', 'reel', 'PB11', 'El entorno también se documenta', 'El proyecto no se explica solo. También su entorno', 'comment_keyword', 'DRAFT', 24, 'statement', '["El proyecto no se explica solo. También su entorno", "El plano no es una promesa: es una referencia", "Se documenta el entorno, no solo el edificio", "Lo que se puede verificar hoy está en el expediente", "Las condiciones se revisan en sesión", "Comenta PLANO y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 11, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb11", "utm_term": "plano"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb11&utm_term=plano", "keyword": "PLANO", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB11'
);

-- Par 12 · PA12 · A · Cómo se reporta el avance · 2027-02-06 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA12', 'Cómo se reporta el avance', 'reel', '2027-02-06T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa12-final-Udg3SVsiuyuiu6iquVzC3obLkJ7CSQ.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa12-cover-MHHZo381e6Kr7d1FRAsb11xTBsFdZJ.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa12-cover-MHHZo381e6Kr7d1FRAsb11xTBsFdZJ.png', 'El avance no se cuenta: se documenta. Hoy la obra aún no inicia; lo que ya existe es el expediente y el estado del proyecto por escrito. Sin fechas prometidas ni promesas de resultado. Comenta OPERA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'OPERA', 'D6', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 23, date '2027-02-06', 'instagram', 'reel', 'PA12', 'Cómo se reporta el avance', 'El avance no se cuenta. Se documenta', 'comment_keyword', 'DRAFT', 24, 'statement', '["El avance no se cuenta. Se documenta", "El avance se documenta en el Project Status Report", "La obra aún no inicia; lo que existe hoy es el expediente", "Sin fechas prometidas ni promesas de resultado", "El equipo revisa contigo el estado antes de decidir", "Comenta OPERA y te comparto la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 12, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa12", "utm_term": "opera"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa12&utm_term=opera", "keyword": "OPERA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA12'
);

-- Par 12 · PB12 · B · Cómo se reporta el avance · 2027-02-08 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB12', 'Cómo se reporta el avance', 'reel', '2027-02-08T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb12-final-dXabJmTPhgvlIAps5mflhLJZHvNKrB.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb12-cover-3dHdq5E7eis64P7z1aAUm4T2l9bpHV.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb12-cover-3dHdq5E7eis64P7z1aAUm4T2l9bpHV.png', 'El avance no se cuenta: se documenta. Hoy la obra aún no inicia; lo que ya existe es el expediente y el estado del proyecto por escrito. Sin fechas prometidas ni promesas de resultado. Comenta OPERA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'OPERA', 'D6', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 24, date '2027-02-08', 'instagram', 'reel', 'PB12', 'Cómo se reporta el avance', 'El avance no se cuenta. Se documenta', 'comment_keyword', 'DRAFT', 24, 'statement', '["El avance no se cuenta. Se documenta", "El avance se documenta en el Project Status Report", "La obra aún no inicia; lo que existe hoy es el expediente", "Sin fechas prometidas ni promesas de resultado", "El equipo revisa contigo el estado antes de decidir", "Comenta OPERA y te comparto la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 12, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb12", "utm_term": "opera"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb12&utm_term=opera", "keyword": "OPERA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB12'
);

-- Par 13 · PA13 · A · Los niveles, por nombre · 2027-02-10 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA13', 'Los niveles, por nombre', 'reel', '2027-02-10T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa13-final-HRYulsfUiruI7z3wj7qdMzFrfsRPs0.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa13-cover-KDqvZ91EE0spkbI0AWKjJ7kbhkz7j0.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa13-cover-KDqvZ91EE0spkbI0AWKjJ7kbhkz7j0.png', 'Los niveles tienen nombre: Explorador, Residente, Embajador y Riviera Owner. Cada uno con derechos y condiciones escritas, revisadas en sesión y en el contrato. Sin letra chica. Comenta NIVEL y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'NIVEL', 'D4', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 25, date '2027-02-10', 'instagram', 'reel', 'PA13', 'Los niveles, por nombre', 'Los niveles tienen nombre. No categorías inventadas', 'comment_keyword', 'DRAFT', 24, 'statement', '["Los niveles tienen nombre. No categorías inventadas", "Explorador, Residente, Embajador, Riviera Owner", "Cada nivel tiene derechos y condiciones escritas", "Lo que cambia entre niveles se revisa en sesión", "Sin letra chica: está en el contrato", "Comenta NIVEL y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 13, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa13", "utm_term": "nivel"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa13&utm_term=nivel", "keyword": "NIVEL", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA13'
);

-- Par 13 · PB13 · B · Los niveles, por nombre · 2027-02-12 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB13', 'Los niveles, por nombre', 'reel', '2027-02-12T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb13-final-ZqGUX7deAlPIVb9qmiexfK3kHog4sE.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb13-cover-DRUl9y1nmMN3zzcXOOOuE2JIMmuC5D.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb13-cover-DRUl9y1nmMN3zzcXOOOuE2JIMmuC5D.png', 'Los niveles tienen nombre: Explorador, Residente, Embajador y Riviera Owner. Cada uno con derechos y condiciones escritas, revisadas en sesión y en el contrato. Sin letra chica. Comenta NIVEL y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'NIVEL', 'D4', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 26, date '2027-02-12', 'instagram', 'reel', 'PB13', 'Los niveles, por nombre', 'Los niveles tienen nombre. No categorías inventadas', 'comment_keyword', 'DRAFT', 24, 'statement', '["Los niveles tienen nombre. No categorías inventadas", "Explorador, Residente, Embajador, Riviera Owner", "Cada nivel tiene derechos y condiciones escritas", "Lo que cambia entre niveles se revisa en sesión", "Sin letra chica: está en el contrato", "Comenta NIVEL y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 13, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb13", "utm_term": "nivel"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb13&utm_term=nivel", "keyword": "NIVEL", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB13'
);

-- Par 14 · PA14 · A · Cómo se entra: el proceso completo · 2027-02-14 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA14', 'Cómo se entra: el proceso completo', 'reel', '2027-02-14T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa14-final-VUDwuJ9HEKpsmdRB2lGeiM6J9E7QJx.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa14-cover-EwH6TJ2ZR2OBZGxt8IiwArmPZPQbyu.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa14-cover-EwH6TJ2ZR2OBZGxt8IiwArmPZPQbyu.png', 'Entrar no es un clic: es un proceso. Primero se revisa el expediente, después las condiciones en sesión y luego se firma el contrato. Cada paso queda por escrito. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 27, date '2027-02-14', 'instagram', 'reel', 'PA14', 'Cómo se entra: el proceso completo', 'Entrar no es un clic. Es un proceso', 'comment_keyword', 'DRAFT', 24, 'statement', '["Entrar no es un clic. Es un proceso", "Primero se revisa el expediente", "Después se revisan las condiciones en sesión", "Luego se firma el contrato", "Cada paso queda por escrito", "Comenta PARTIDA y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 14, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa14", "utm_term": "partida"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa14&utm_term=partida", "keyword": "PARTIDA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA14'
);

-- Par 14 · PB14 · B · Cómo se entra: el proceso completo · 2027-02-16 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB14', 'Cómo se entra: el proceso completo', 'reel', '2027-02-16T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb14-final-5ivLAcS7Us4OJDqeELoKnHXSw87Iw4.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb14-cover-hd5qbc9hmQpGryT8vUf7NOZYGFSJgh.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb14-cover-hd5qbc9hmQpGryT8vUf7NOZYGFSJgh.png', 'Entrar no es un clic: es un proceso. Primero se revisa el expediente, después las condiciones en sesión y luego se firma el contrato. Cada paso queda por escrito. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 28, date '2027-02-16', 'instagram', 'reel', 'PB14', 'Cómo se entra: el proceso completo', 'Entrar no es un clic. Es un proceso', 'comment_keyword', 'DRAFT', 24, 'statement', '["Entrar no es un clic. Es un proceso", "Primero se revisa el expediente", "Después se revisan las condiciones en sesión", "Luego se firma el contrato", "Cada paso queda por escrito", "Comenta PARTIDA y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 14, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb14", "utm_term": "partida"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb14&utm_term=partida", "keyword": "PARTIDA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB14'
);

-- Par 15 · PA15 · A · Qué cambia cuando la etapa avanza · 2027-02-18 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA15', 'Qué cambia cuando la etapa avanza', 'reel', '2027-02-18T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa15-final-UZ79jknIrT06de0ROYBhjbHip2Rqtu.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa15-cover-1ALYyHpISOcXOXzu4pSI1nUgeNc7Kq.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa15-cover-1ALYyHpISOcXOXzu4pSI1nUgeNc7Kq.png', 'Cuando la etapa avanza, cambian las condiciones. La etapa fundadora es el punto de partida y no es permanente: se cierra cuando el proyecto avanza. La siguiente etapa tiene sus propias reglas, revisadas en sesión. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 29, date '2027-02-18', 'instagram', 'reel', 'PA15', 'Qué cambia cuando la etapa avanza', 'Cuando la etapa avanza, cambian las condiciones', 'comment_keyword', 'DRAFT', 24, 'statement', '["Cuando la etapa avanza, cambian las condiciones", "La etapa fundadora es el punto de partida", "No es permanente: se cierra cuando el proyecto avanza", "La siguiente etapa tiene sus propias reglas", "Las condiciones se revisan en sesión", "Comenta ETAPA y te comparto la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 15, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa15", "utm_term": "etapa"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa15&utm_term=etapa", "keyword": "ETAPA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA15'
);

-- Par 15 · PB15 · B · Qué cambia cuando la etapa avanza · 2027-02-20 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB15', 'Qué cambia cuando la etapa avanza', 'reel', '2027-02-20T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb15-final-SGlBbfsXVhQk08cv9Q1jWHYmXBnKVe.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb15-cover-P51MlvFgjoKYSmlCDyE5QaLbAIYYtq.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb15-cover-P51MlvFgjoKYSmlCDyE5QaLbAIYYtq.png', 'Cuando la etapa avanza, cambian las condiciones. La etapa fundadora es el punto de partida y no es permanente: se cierra cuando el proyecto avanza. La siguiente etapa tiene sus propias reglas, revisadas en sesión. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 30, date '2027-02-20', 'instagram', 'reel', 'PB15', 'Qué cambia cuando la etapa avanza', 'Cuando la etapa avanza, cambian las condiciones', 'comment_keyword', 'DRAFT', 24, 'statement', '["Cuando la etapa avanza, cambian las condiciones", "La etapa fundadora es el punto de partida", "No es permanente: se cierra cuando el proyecto avanza", "La siguiente etapa tiene sus propias reglas", "Las condiciones se revisan en sesión", "Comenta ETAPA y te comparto la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 15, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb15", "utm_term": "etapa"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb15&utm_term=etapa", "keyword": "ETAPA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB15'
);

-- Par 16 · PA16 · A · La decisión se toma por escrito · 2027-02-22 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA16', 'La decisión se toma por escrito', 'reel', '2027-02-22T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa16-final-NCaZTWL8OZFx4BYYoJkZRM9pKCet3K.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa16-cover-6WS9TAHS13WfB88p3DW4LmdBHJJfUf.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa16-cover-6WS9TAHS13WfB88p3DW4LmdBHJJfUf.png', 'Lo que no está por escrito, no está decidido. La decisión se toma con el expediente a la vista: titularidad, contratos y riesgos documentados, y el equipo revisa contigo antes de firmar. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 31, date '2027-02-22', 'instagram', 'reel', 'PA16', 'La decisión se toma por escrito', 'Lo que no está por escrito, no está decidido', 'comment_keyword', 'DRAFT', 24, 'statement', '["Lo que no está por escrito, no está decidido", "La decisión se toma con el expediente a la vista", "Titularidad, contratos y riesgos por escrito", "El equipo revisa contigo antes de firmar", "Las condiciones se revisan en sesión", "Comenta PARTIDA y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 16, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa16", "utm_term": "partida"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa16&utm_term=partida", "keyword": "PARTIDA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA16'
);

-- Par 16 · PB16 · B · La decisión se toma por escrito · 2027-02-24 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB16', 'La decisión se toma por escrito', 'reel', '2027-02-24T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb16-final-nss2ydQKi7Ty2UUvhlPObxi3N7pnuF.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb16-cover-UPkqhCYmDoNEcMnbo1Em0ydgeKdYec.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb16-cover-UPkqhCYmDoNEcMnbo1Em0ydgeKdYec.png', 'Lo que no está por escrito, no está decidido. La decisión se toma con el expediente a la vista: titularidad, contratos y riesgos documentados, y el equipo revisa contigo antes de firmar. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 32, date '2027-02-24', 'instagram', 'reel', 'PB16', 'La decisión se toma por escrito', 'Lo que no está por escrito, no está decidido', 'comment_keyword', 'DRAFT', 24, 'statement', '["Lo que no está por escrito, no está decidido", "La decisión se toma con el expediente a la vista", "Titularidad, contratos y riesgos por escrito", "El equipo revisa contigo antes de firmar", "Las condiciones se revisan en sesión", "Comenta PARTIDA y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 16, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb16", "utm_term": "partida"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb16&utm_term=partida", "keyword": "PARTIDA", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB16'
);

-- Par 17 · PA17 · A · El expediente se lee completo · 2027-02-26 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA17', 'El expediente se lee completo', 'reel', '2027-02-26T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa17-final-FhUf2pZ6z3CXPB7XM7adDciqw65ziV.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa17-cover-MBdIJsUd9PkgpQrZjJphQu2aSVC2v6.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa17-cover-MBdIJsUd9PkgpQrZjJphQu2aSVC2v6.png', 'Un expediente se lee completo, no en capturas. Se revisa con calma y con el equipo; lo que falta se declara, no se esconde. Las condiciones se revisan en sesión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 33, date '2027-02-26', 'instagram', 'reel', 'PA17', 'El expediente se lee completo', 'Un expediente se lee completo. No en capturas', 'comment_keyword', 'DRAFT', 24, 'statement', '["Un expediente se lee completo. No en capturas", "El expediente no se resume en una imagen", "Se lee completo, con calma y con el equipo", "Lo que falta se declara, no se esconde", "Las condiciones se revisan en sesión", "Comenta EXPEDIENTE y te mando la lista"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 17, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa17", "utm_term": "expediente"}, "link": "https://snarai.aztecaz.xyz/fundador/expediente?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa17&utm_term=expediente", "keyword": "EXPEDIENTE", "landing": "https://snarai.aztecaz.xyz/fundador/expediente"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA17'
);

-- Par 17 · PB17 · B · El expediente se lee completo · 2027-02-28 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB17', 'El expediente se lee completo', 'reel', '2027-02-28T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb17-final-Z4ntwWIg5UwWfxLdoYvS6CLUFsB7FU.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb17-cover-g5KFy3Ga7B44Uctz4ZAfhaynGadjVP.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb17-cover-g5KFy3Ga7B44Uctz4ZAfhaynGadjVP.png', 'Un expediente se lee completo, no en capturas. Se revisa con calma y con el equipo; lo que falta se declara, no se esconde. Las condiciones se revisan en sesión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 34, date '2027-02-28', 'instagram', 'reel', 'PB17', 'El expediente se lee completo', 'Un expediente se lee completo. No en capturas', 'comment_keyword', 'DRAFT', 24, 'statement', '["Un expediente se lee completo. No en capturas", "El expediente no se resume en una imagen", "Se lee completo, con calma y con el equipo", "Lo que falta se declara, no se esconde", "Las condiciones se revisan en sesión", "Comenta EXPEDIENTE y te mando la lista"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 17, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb17", "utm_term": "expediente"}, "link": "https://snarai.aztecaz.xyz/fundador/expediente?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb17&utm_term=expediente", "keyword": "EXPEDIENTE", "landing": "https://snarai.aztecaz.xyz/fundador/expediente"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB17'
);

-- Par 18 · PA18 · A · El cierre de la etapa fundadora · 2027-03-02 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA18', 'El cierre de la etapa fundadora', 'reel', '2027-03-02T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa18-final-GpmBtqGQn7UoEXuSTvSGgxnK0ILC22.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa18-cover-0hcXRuBDFmgDlQjKG0BHEJ5ebUNFn0.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pa18-cover-0hcXRuBDFmgDlQjKG0BHEJ5ebUNFn0.png', 'La etapa fundadora tiene un cierre, no una fecha inventada. Se cierra cuando el proyecto avanza; no hay fecha pública ni promesa de cupo. Lo que sigue se revisa en sesión. Comenta FUNDADOR y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 35, date '2027-03-02', 'instagram', 'reel', 'PA18', 'El cierre de la etapa fundadora', 'La etapa fundadora tiene un cierre. No una fecha inventada', 'comment_keyword', 'DRAFT', 24, 'statement', '["La etapa fundadora tiene un cierre. No una fecha inventada", "Se cierra cuando el proyecto avanza", "No hay fecha pública de cierre", "No hay promesa de cupo", "Lo que sigue se revisa en sesión", "Comenta FUNDADOR y te mando la guía"]'::jsonb, true, '{"style": {"track": "A", "voice": "marto", "pairId": 18, "phase": 2, "palette": "verde-marto", "template": "verde-marto", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "11:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pa18", "utm_term": "fundador"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pa18&utm_term=fundador", "keyword": "FUNDADOR", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PA18'
);

-- Par 18 · PB18 · B · El cierre de la etapa fundadora · 2027-03-04 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB18', 'El cierre de la etapa fundadora', 'reel', '2027-03-04T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb18-final-voKLOjiiNNANjCdbN0kPnazGU575ZO.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb18-cover-L09yCpB2qDMMnyk2H61Ca3muAcz3eU.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo-f2/pb18-cover-L09yCpB2qDMMnyk2H61Ca3muAcz3eU.png', 'La etapa fundadora tiene un cierre, no una fecha inventada. Se cierra cuando el proyecto avanza; no hay fecha pública ni promesa de cupo. Lo que sigue se revisa en sesión. Comenta FUNDADOR y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', false, null, null, 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=content_publications.approved,
  approved_by=content_publications.approved_by,
  approved_at=content_publications.approved_at,
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status=case when content_publications.status='published' then 'published' else 'pending' end,
  error=null, updated_at=now();

insert into content_calendar_items
  (organization_id, project_id, calendar_key, day_index, scheduled_for, channel, format, series_no, title, hook, mechanic, status, duration_seconds, cover_variant, beats, is_produced, publish_config)
select 'snarai', 17, 'snarai-paralelo-2027', 36, date '2027-03-04', 'instagram', 'reel', 'PB18', 'El cierre de la etapa fundadora', 'La etapa fundadora tiene un cierre. No una fecha inventada', 'comment_keyword', 'DRAFT', 24, 'statement', '["La etapa fundadora tiene un cierre. No una fecha inventada", "Se cierra cuando el proyecto avanza", "No hay fecha pública de cierre", "No hay promesa de cupo", "Lo que sigue se revisa en sesión", "Comenta FUNDADOR y te mando la guía"]'::jsonb, true, '{"style": {"track": "B", "voice": "sn_oficial", "pairId": 18, "phase": 2, "palette": "azul-femenina", "template": "azul-femenina", "experiment": "snarai-paralelo-2027", "planned_time_cdmx": "16:00"}, "instagram": {"mode": "post", "human_steps": ["publicar en el horario planificado", "responder comentarios con la keyword"]}, "attribution": {"utm": {"utm_source": "instagram", "utm_medium": "organic_social", "utm_campaign": "snarai-paralelo-2027", "utm_content": "pb18", "utm_term": "fundador"}, "link": "https://snarai.aztecaz.xyz/fundador?utm_source=instagram&utm_medium=organic_social&utm_campaign=snarai-paralelo-2027&utm_content=pb18&utm_term=fundador", "keyword": "FUNDADOR", "landing": "https://snarai.aztecaz.xyz/fundador"}}'::jsonb
where not exists (
  select 1 from content_calendar_items
  where calendar_key = 'snarai-paralelo-2027' and series_no = 'PB18'
);

commit;
