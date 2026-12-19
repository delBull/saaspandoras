-- Reconciliación cola S'Narai · 2026-12-19 · plan dual (verde/Marto + azul/voz femenina)
-- Backup previo: scratch/backups/content_publications-before-reconcile-2026-12-19.json
-- y scratch/backups/x_posts-before-reconcile-2026-12-19.json
begin;

insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'F01', 'La obra aún no inicia', 'reel', '2026-12-22T20:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f01-final-rMjvhcoR8VUvKgPhKLrHJavvaTHUWj.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f01-cover-ILPhsVFmZvaJINaQRW2hUTnUCqe02T.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f01-cover-ILPhsVFmZvaJINaQRW2hUTnUCqe02T.png', 'S''Narai está en su etapa inicial. La obra aún no comienza.

Esta etapa reúne el capital para arrancar el proyecto y no es permanente; lo que ya puedes revisar es el expediente, el contrato y la gobernanza.

Comenta FUNDADOR y te mando la guía. Sin promesas de resultado: lo escrito se revisa con el equipo.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (aprobación 19 dic)', now(), 'FUNDADOR', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'F02', 'Por qué existe la etapa fundadora', 'carousel', '2026-12-24T20:00:00-06:00'::timestamptz, '[{"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-01-CG3Yyiyc6VSODCtmWP6WJSlrGUVwK0.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-02-Pe2ozH7rYoWqvraeWdBz6DDFRRJv0g.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-03-iEyRxnGe3nJ6QVxAEFvg3fMCxoJmhY.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-04-QIpRqht5g1LdgYJFQ9phvVHJg82TL6.png"}, {"type": "image", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-05-6EDUuTx1cdkkVmPhU7x8AjuNxc66kc.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f02-slide-01-CG3Yyiyc6VSODCtmWP6WJSlrGUVwK0.png', 'Un proyecto no empieza con la obra. Empieza con su punto de partida.

La etapa fundadora es la primera etapa de S''Narai: reúne el capital para arrancar el proyecto. El avance se documenta en el Project Status Report y las condiciones se revisan en sesión con el equipo.

Comenta ETAPA y te mando la guía.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (aprobación 19 dic)', now(), 'ETAPA', 'D9', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();
insert into content_publications
  (canonical_org_id, series, title, kind, scheduled_at, media_urls, cover_url, caption, approved, approved_by, approved_at, promise_keyword, deliverable_code, status)
values
  ('snarai', 'F03', 'Antes de la obra, esto ya existe', 'reel', '2026-12-26T20:00:00-06:00'::timestamptz, '[{"type": "video", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f03-final-iYwdbORQkjJTnKu7vGdc7RpWp3vgV4.mp4"}, {"type": "cover", "url": "https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f03-cover-sc8XrWxKn1ECpqwb0NPRj772muDA0x.png"}]'::jsonb, 'https://tijmominzejmm3h6.public.blob.vercel-storage.com/snarai/founder/f03-cover-sc8XrWxKn1ECpqwb0NPRj772muDA0x.png', 'No tienes que esperar a la obra para revisar el expediente.

Antes de la obra, esto ya existe: expediente, gobernanza, riesgos declarados y estado del proyecto. Todo se revisa con el equipo antes de cualquier decisión.

Comenta EXPEDIENTE y te mando la lista.

#Bucerias #RivieraNayarit #Nayarit #SNarai #EtapaFundadora', true, 'marco (aprobación 19 dic)', now(), 'EXPEDIENTE', 'D2', 'pending')
on conflict (canonical_org_id, series) do update set
  title=excluded.title, kind=excluded.kind, scheduled_at=excluded.scheduled_at,
  media_urls=excluded.media_urls, cover_url=excluded.cover_url, caption=excluded.caption,
  approved=true, approved_by=excluded.approved_by, approved_at=now(),
  promise_keyword=excluded.promise_keyword, deliverable_code=excluded.deliverable_code,
  status='pending', updated_at=now();

update content_publications set scheduled_at='2026-12-27T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='07' and status='pending';
update content_publications set scheduled_at='2026-12-29T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='09' and status='pending';
update content_publications set scheduled_at='2026-12-28T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='11' and status='pending';
update content_publications set scheduled_at='2027-01-04T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='13' and status='pending';

update content_publications
set approved=true,
    approved_by=coalesce(approved_by, 'marco (aprobación 19 dic)'),
    approved_at=coalesce(approved_at, now()),
    updated_at=now()
where canonical_org_id='snarai' and status='pending' and series in ('06','C3','C5','14','17','19','tanda-a-reel-02','tanda-b-carrusel-05','tanda-a-reel-04','tanda-b-carrusel-03','tanda-a-reel-05','tanda-e-especial-largo','tanda-b-carrusel-02','tanda-b-carrusel-04','tanda-a2-reel-01','tanda-e-especial-documento','tanda-a2-reel-06','tanda-a2-reel-07','07','09','11','13','b-s1-02','b-s1-03','b-s1-04','b-s2-01','b-s2-02','b-s2-03','b-s2-04','b-s3-01','b-s3-02','b-s3-03','b-s3-04','SV-03','SV-04','SV-05','SV-06','SV-07','SV-11','SER-serie-c4-niveles-01','SER-serie-c4-niveles-03','SER-serie-c4-niveles-04','SER-serie-c4-niveles-06','SER-serie-c4-niveles-07','SER-serie-c5-plano-01','SER-serie-c5-plano-02','tanda-d-extra-04');

update content_publications set approved=false, approved_by=null, approved_at=null, updated_at=now() where canonical_org_id='snarai' and series='C4' and status='pending';

update x_posts set scheduled_at='2027-01-23T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='x-manual-15-preguntas-frecuentes' and status='pending';
update x_posts set scheduled_at='2027-01-24T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='x-manual-16-no-es-hospedaje' and status='pending';
update x_posts set scheduled_at='2027-01-25T20:00:00-06:00'::timestamptz, updated_at=now() where canonical_org_id='snarai' and series='x-manual-17-expediente-completo' and status='pending';

update x_posts
set approved=true,
    approved_by=coalesce(approved_by, 'marco (aprobación 19 dic)'),
    approved_at=coalesce(approved_at, now()),
    updated_at=now()
where canonical_org_id='snarai' and status='pending';
commit;
