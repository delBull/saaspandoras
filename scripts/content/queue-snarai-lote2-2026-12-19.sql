-- Lote 2 S'Narai · 2026-12-19 · fundadora restante + camino paralelo dual
-- Generado por snarai-studio/scripts/build_queue_sql_lote2.py
-- FW01-FW02 son status manual de WhatsApp: no entran a content_publications.
begin;

-- F04 · reel verde/Marto · 29 dic 11:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'F04', 'La etapa fundadora no es permanente', 'reel', '2026-12-29T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f04-final-ZnyhDJEjZ4N8PKhCZx2m6hRUYw13Jh.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f04-cover-MjA0YPtFOgLLjg0zqkhnHgqbpWd6RI.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f04-cover-MjA0YPtFOgLLjg0zqkhnHgqbpWd6RI.png', 'La etapa fundadora existe antes de la obra y no es permanente: se cierra cuando el proyecto avanza. No hay fecha pública de cierre ni promesa de cupo. Si quieres revisar el expediente y las condiciones, empieza ahora. Comenta FUNDADOR y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- F05 · carrusel verde/Marto · 31 dic 16:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'F05', 'Qué se gana en el punto de partida', 'carousel', '2026-12-31T16:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-01-zYcwbv5CtY6mlZ1p90t0RvHg6af2ft.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-02-LhDJX3Z9ExM6BGvmhFHdKTxFFGyhE1.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-03-7ehLbzE9VNAfmcS0ypbYmkY4RJmfDn.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-04-RqSPMxgvPrNAkcaSn6S6IuYkRjoY76.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-05-F3Qdj9kTWvktVDbvDc5xaLGy56pEeh.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f05-slide-01-zYcwbv5CtY6mlZ1p90t0RvHg6af2ft.png', 'Entrar en la etapa fundadora es entrar antes de la obra: acceso al expediente y al proceso antes del cierre, revisión del Título de Propiedad y del contrato, y derechos de uso y participación conforme al contrato. Las condiciones se revisan en sesión. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Historias fundadoras · 12:00 CDMX
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'FS01', 'FS01 · Hoy', 'story', '2026-12-22T12:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fs01-W0vIZiZOWqz3dErO7BwM6EgbUFYulC.png"}]'::jsonb, NULL, 'S''Narai está en etapa inicial. La obra aún no inicia. Enlace a /fundador o respuesta FUNDADOR.', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'FS02', 'FS02 · Por qué existe', 'story', '2026-12-23T12:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fs02-agdzqsOqP31CJQDt3D7jcafrciQIUJ.png"}]'::jsonb, NULL, 'La etapa que reúne el capital para arrancar. Respuesta ETAPA.', true, 'marco (GO producción 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'FS03', 'FS03 · Antes de la obra', 'story', '2026-12-31T12:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fs03-1bOS0MnlPmSIIF36qvO09v4NElaNPg.png"}]'::jsonb, NULL, 'Expediente. Contrato. Gobernanza. Riesgos. Respuesta EXPEDIENTE.', true, 'marco (GO producción 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'FS04', 'FS04 · No es permanente', 'story', '2027-01-01T12:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fs04-ezmVnkekdRpcivK5dHDOD0A1szh6iv.png"}]'::jsonb, NULL, 'La etapa fundadora tiene un cierre. Respuesta FUNDADOR.', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Camino paralelo dual 2027 · 16 reels (8 pares A verde/Marto + B azul/voz femenina)
-- Par 1 · PA01 · A · El punto de partida
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA01', 'El punto de partida', 'reel', '2027-01-11T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa01-final-siWSWYKQMhaPILdvf4w3EtVPKhCa4v.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa01-cover-6HTDP6CaAinueYOdDYXHdX7mkZyEIY.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa01-cover-6HTDP6CaAinueYOdDYXHdX7mkZyEIY.png', 'S''Narai está en su etapa inicial. La obra aún no comienza. La etapa fundadora es la primera etapa del proyecto: reúne el capital para arrancar y no es permanente. Lo que ya puedes revisar está en el expediente. Comenta FUNDADOR y te mando la guía. Sin promesas de resultado: lo escrito se revisa con el equipo.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 1 · PB01 · B · El punto de partida
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB01', 'El punto de partida', 'reel', '2027-01-13T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb01-final-zQ3jcpfWD15oOTGvFhakk23HmpCb42.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb01-cover-oCjn7tQlcuPosdsK23z71HS0Y8KP5U.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb01-cover-oCjn7tQlcuPosdsK23z71HS0Y8KP5U.png', 'S''Narai está en su etapa inicial. La obra aún no comienza. La etapa fundadora es la primera etapa del proyecto: reúne el capital para arrancar y no es permanente. Lo que ya puedes revisar está en el expediente. Comenta FUNDADOR y te mando la guía. Sin promesas de resultado: lo escrito se revisa con el equipo.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 2 · PA02 · A · Antes de la obra, esto ya existe
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA02', 'Antes de la obra, esto ya existe', 'reel', '2027-01-18T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa02-final-RCrDmauHz1QXhPv26MOO0w2G1jLOAr.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa02-cover-apPlmXBABofciWg5FV1zEkkC4dTXWR.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa02-cover-apPlmXBABofciWg5FV1zEkkC4dTXWR.png', 'Antes de la obra, esto ya existe: expediente, gobernanza, riesgos declarados y estado del proyecto. Todo se revisa con el equipo antes de cualquier decisión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 2 · PB02 · B · Antes de la obra, esto ya existe
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB02', 'Antes de la obra, esto ya existe', 'reel', '2027-01-17T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb02-final-OsXYd9XLMTP6S04IsKmpfM7FohofYp.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb02-cover-jqEWEMAlqcNQ5pIlULMkavnNYXt82z.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb02-cover-jqEWEMAlqcNQ5pIlULMkavnNYXt82z.png', 'Antes de la obra, esto ya existe: expediente, gobernanza, riesgos declarados y estado del proyecto. Todo se revisa con el equipo antes de cualquier decisión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 3 · PA03 · A · No es permanente
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA03', 'No es permanente', 'reel', '2027-01-25T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa03-final-mkewdruoqd3TztB5ez08OjCGlKFzu0.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa03-cover-G5M15P0UNoMSpfhbqDlMz0r4fxxa01.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa03-cover-G5M15P0UNoMSpfhbqDlMz0r4fxxa01.png', 'La etapa fundadora es previa a la obra y no es permanente: se cierra cuando el proyecto avanza. No hay fecha pública de cierre ni promesa de cupo. Si quieres revisar el expediente y las condiciones, empieza ahora. Comenta FUNDADOR y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 3 · PB03 · B · No es permanente
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB03', 'No es permanente', 'reel', '2027-01-29T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb03-final-IwHxMRwwEsRmZdiXQpWjYP7B5RB62g.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb03-cover-jig8vCACU4qB0377EOlMPgsaGucfwV.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb03-cover-jig8vCACU4qB0377EOlMPgsaGucfwV.png', 'La etapa fundadora es previa a la obra y no es permanente: se cierra cuando el proyecto avanza. No hay fecha pública de cierre ni promesa de cupo. Si quieres revisar el expediente y las condiciones, empieza ahora. Comenta FUNDADOR y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 4 · PA04 · A · Qué se gana al entrar primero
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA04', 'Qué se gana al entrar primero', 'reel', '2027-02-01T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa04-final-t9LrmFxpuUyX9NoK0XcoIUgfxYmuxY.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa04-cover-Qjc4kDfiQ2NQlfMDbqaz9FlfCKFWfm.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa04-cover-Qjc4kDfiQ2NQlfMDbqaz9FlfCKFWfm.png', 'Entrar en la etapa fundadora es entrar antes de la obra: acceso al expediente y al proceso antes del cierre, revisión del Título de Propiedad y del contrato, y derechos de uso y participación conforme al contrato. Las condiciones se revisan en sesión. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 4 · PB04 · B · Qué se gana al entrar primero
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB04', 'Qué se gana al entrar primero', 'reel', '2027-02-04T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb04-final-047HljFjoDlDJwlFHALvbfE0L1lUgr.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb04-cover-Mb1klRxfygRbhEegsgYnSzesNvjltZ.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb04-cover-Mb1klRxfygRbhEegsgYnSzesNvjltZ.png', 'Entrar en la etapa fundadora es entrar antes de la obra: acceso al expediente y al proceso antes del cierre, revisión del Título de Propiedad y del contrato, y derechos de uso y participación conforme al contrato. Las condiciones se revisan en sesión. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 5 · PA05 · A · Qué sigue: Etapa Estratégica
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA05', 'Qué sigue: Etapa Estratégica', 'reel', '2027-02-08T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa05-final-bhjPJnjrW3QZXRE7EheHqriMxi8d1I.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa05-cover-p7kwV7ATkpVft6CZfUVhqTF8o4xEYx.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa05-cover-p7kwV7ATkpVft6CZfUVhqTF8o4xEYx.png', 'La etapa fundadora no es el final: es el punto de partida. Después viene la etapa estratégica, cuando el proyecto avanza. Las condiciones se revisan en sesión; no hay fecha pública ni promesa de cupo. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 5 · PB05 · B · Qué sigue: Etapa Estratégica
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB05', 'Qué sigue: Etapa Estratégica', 'reel', '2027-02-11T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb05-final-UMdtt9U2qrLFQ1Cw9JMYECZRPOIE83.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb05-cover-W0x5hKWyX8QhqofBbikoR85a85uUe3.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb05-cover-W0x5hKWyX8QhqofBbikoR85a85uUe3.png', 'La etapa fundadora no es el final: es el punto de partida. Después viene la etapa estratégica, cuando el proyecto avanza. Las condiciones se revisan en sesión; no hay fecha pública ni promesa de cupo. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 6 · PA06 · A · Después: Etapa Pública
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA06', 'Después: Etapa Pública', 'reel', '2027-02-16T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa06-final-rOKcvutfq1ShUgB1zR4OU6TNXLDGIA.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa06-cover-AsILSiwTsV4UBunLPu9e2EFuCYQ0ej.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa06-cover-AsILSiwTsV4UBunLPu9e2EFuCYQ0ej.png', 'La etapa pública es posterior a la estratégica. Mismas reglas de transparencia, contrato y documentación del avance en el Project Status Report. Sin fechas prometidas ni promesas de resultado. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 6 · PB06 · B · Después: Etapa Pública
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB06', 'Después: Etapa Pública', 'reel', '2027-02-18T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb06-final-hO0g3j2CsJVY5SaKqoPfeoyDMVqtID.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb06-cover-3qX5vo0bMwbZh5zsDFDI6KBPP5sAaK.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb06-cover-3qX5vo0bMwbZh5zsDFDI6KBPP5sAaK.png', 'La etapa pública es posterior a la estratégica. Mismas reglas de transparencia, contrato y documentación del avance en el Project Status Report. Sin fechas prometidas ni promesas de resultado. Comenta ETAPA y te comparto la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 7 · PA07 · A · Cómo se lee un proyecto por etapas
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA07', 'Cómo se lee un proyecto por etapas', 'reel', '2027-02-22T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa07-final-91SHvSM9YFUeY4UEO5ENjVTy2p83D0.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa07-cover-EWkK39TiXaDxxULI8A4LG5MIsfAfZV.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa07-cover-EWkK39TiXaDxxULI8A4LG5MIsfAfZV.png', 'Un proyecto se entiende por etapas. Primero, dónde está hoy; después, qué documentos ya existen. El avance se documenta en el Project Status Report y las condiciones se revisan en sesión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 7 · PB07 · B · Cómo se lee un proyecto por etapas
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB07', 'Cómo se lee un proyecto por etapas', 'reel', '2027-02-25T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb07-final-taVpafdF4xrWSrQXSiKpkjYcx2HYhp.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb07-cover-quYzTbhuMmeT810Rvvf532QqvwGMWr.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb07-cover-quYzTbhuMmeT810Rvvf532QqvwGMWr.png', 'Un proyecto se entiende por etapas. Primero, dónde está hoy; después, qué documentos ya existen. El avance se documenta en el Project Status Report y las condiciones se revisan en sesión. Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 8 · PA08 · A · Decidir con el expediente a la vista
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PA08', 'Decidir con el expediente a la vista', 'reel', '2027-03-01T16:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa08-final-06LKMO0Ygz5Y5u22Z68rFuLVjXQaVu.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa08-cover-CEY5ihDBB6Zg0l9S75LXHZ6vfRs2PG.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pa08-cover-CEY5ihDBB6Zg0l9S75LXHZ6vfRs2PG.png', 'La decisión se toma con el expediente a la vista: titularidad, contratos, riesgos, gobernanza y estado del proyecto. El equipo revisa contigo antes de cualquier decisión y las condiciones se revisan en sesión. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- Par 8 · PB08 · B · Decidir con el expediente a la vista
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'PB08', 'Decidir con el expediente a la vista', 'reel', '2027-03-04T11:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb08-final-y8QDMcylki1YAqwNsYM8vw8fDQEoXv.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb08-cover-mXm79u5GXcyeVEHxDfb4xbbnFabKIX.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/paralelo/pb08-cover-mXm79u5GXcyeVEHxDfb4xbbnFabKIX.png', 'La decisión se toma con el expediente a la vista: titularidad, contratos, riesgos, gobernanza y estado del proyecto. El equipo revisa contigo antes de cualquier decisión y las condiciones se revisan en sesión. Comenta PARTIDA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (GO producción 19 dic)', now(), 'PARTIDA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

-- X · FX01-FX03 · 6-8 ene 13:00 CDMX
insert into x_posts
  (canonical_org_id, series, format, text, image_url, scheduled_at, status, approved, approved_by, approved_at)
values
  ('snarai', 'FX01', 'ficha', 'Hoy S''Narai está en etapa inicial: la obra aún no comienza. La etapa fundadora es la que reúne el capital para arrancar el proyecto y el avance se documenta en el Project Status Report. Guía: comenta o escribe FUNDADOR.', 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fx01-FF0MmoJOmRKcw4ji1VvdrbIB4COSow.png', '2027-01-06T13:00:00-06:00'::timestamptz, 'pending', true, 'marco (GO producción 19 dic)', now())
on conflict (canonical_org_id, series) do update set
  format=excluded.format, text=excluded.text, image_url=excluded.image_url,
  scheduled_at=excluded.scheduled_at, status='pending', approved=true,
  approved_by=excluded.approved_by, approved_at=now(), updated_at=now();
insert into x_posts
  (canonical_org_id, series, format, text, image_url, scheduled_at, status, approved, approved_by, approved_at)
values
  ('snarai', 'FX02', 'ficha', 'Existe hoy: expediente, contrato, gobernanza, riesgos y Data Room. Viene después: obra y operación, conforme al contrato. Sin fechas prometidas ni promesas de resultado. Escribe EXPEDIENTE y te mando la lista.', 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fx02-sQI4VLSSP8JLKAnavVZ5cS0dh6mR9B.png', '2027-01-07T13:00:00-06:00'::timestamptz, 'pending', true, 'marco (GO producción 19 dic)', now())
on conflict (canonical_org_id, series) do update set
  format=excluded.format, text=excluded.text, image_url=excluded.image_url,
  scheduled_at=excluded.scheduled_at, status='pending', approved=true,
  approved_by=excluded.approved_by, approved_at=now(), updated_at=now();
insert into x_posts
  (canonical_org_id, series, format, text, image_url, scheduled_at, status, approved, approved_by, approved_at)
values
  ('snarai', 'FX03', 'cita', 'La etapa fundadora no es una promoción permanente: es el punto de partida antes de la obra. Cuando el proyecto avanza, la etapa cambia. Si quieres revisar el expediente, empieza ahora. Escribe PARTIDA y te mando la guía.', 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/fx03-WNPZQFs5eWfrx9625icLl2IT8tfyLR.png', '2027-01-08T13:00:00-06:00'::timestamptz, 'pending', true, 'marco (GO producción 19 dic)', now())
on conflict (canonical_org_id, series) do update set
  format=excluded.format, text=excluded.text, image_url=excluded.image_url,
  scheduled_at=excluded.scheduled_at, status='pending', approved=true,
  approved_by=excluded.approved_by, approved_at=now(), updated_at=now();
commit;
