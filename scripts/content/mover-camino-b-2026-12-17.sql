-- Adelanto del calendario Camino B (reels largos / educativos) al 17 dic 2026
--
-- El dueño indicó que la tanda larga es un camino independiente del Camino A y
-- debe empezar hoy. Se conserva el orden y se evitan fechas con reel/carrusel
-- principal del Camino A; las historias pueden compartir día.
--
-- b-s1-01 se marca con scheduled_at = now() para que el publicador la publique
-- de inmediato. El resto queda a las 20:00 America/Mexico_City.
-- Idempotente: una pieza ya publicada no se mueve.

\set ON_ERROR_STOP on
begin;

with plan(series, new_scheduled_at) as (
  values
    ('b-s1-01', now()),
    ('b-s1-02', timestamptz '2026-12-21 20:00:00-06'),
    ('b-s1-03', timestamptz '2026-12-23 20:00:00-06'),
    ('b-s1-04', timestamptz '2026-12-25 20:00:00-06'),
    ('b-s2-01', timestamptz '2026-12-30 20:00:00-06'),
    ('b-s2-02', timestamptz '2027-01-01 20:00:00-06'),
    ('b-s2-03', timestamptz '2027-01-05 20:00:00-06'),
    ('b-s2-04', timestamptz '2027-01-08 20:00:00-06'),
    ('b-s3-01', timestamptz '2027-01-12 20:00:00-06'),
    ('b-s3-02', timestamptz '2027-01-16 20:00:00-06'),
    ('b-s3-03', timestamptz '2027-01-24 20:00:00-06'),
    ('b-s3-04', timestamptz '2027-01-27 20:00:00-06')
)
update content_publications p
   set scheduled_at = plan.new_scheduled_at,
       updated_at = now()
  from plan
 where p.canonical_org_id = 'pandoras'
   and p.series = plan.series
   and p.status in ('pending', 'skipped');

select series, title,
       to_char(scheduled_at at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI') as cdmx,
       status, approved
  from content_publications
 where canonical_org_id = 'pandoras' and series like 'b-s%'
 order by scheduled_at;

commit;
