-- Reprogramación de las piezas de Instagram del 14–20 dic 2026
-- Fecha de aplicación: 2026-12-17 (CDMX)
--
-- Contexto: el retiro de duplicados del 12 dic dejó `skipped` las piezas
-- 04, 05, 06, C3 y SV-01..SV-07. El dueño indicó reprogramarlas a partir de hoy
-- (17 dic) y mantener varios caminos en paralelo.
--
-- Nuevo calendario (20:00 America/Mexico_City):
--   17 dic  04 reel       + SV-01 story
--   18 dic  05 reel       + SV-02 story
--   19 dic  06 reel       + SV-03 story
--   20 dic  C3 carrusel   + SV-04 story
--   21 dic  SV-05 story   (en paralelo con b-s1-01)
--   22 dic  SV-06 story   (en paralelo con 07)
--   23 dic  SV-07 story   (en paralelo con b-s1-02)
--
-- Además corrige captions con `\n` literal (doble escape) en filas no publicadas.
-- Idempotente: una fila ya `published` no se toca.

\set ON_ERROR_STOP on
begin;

-- 1) Captions con `\n` literal → salto de línea real (sólo no publicadas).
update content_publications
   set caption = replace(caption, E'\\n', E'\n'),
       updated_at = now()
 where caption is not null
   and position(chr(92) in caption) > 0
   and status <> 'published';

-- 2) Reprogramación de las 11 piezas del bloque 14–20.
with plan(series, new_scheduled_at) as (
  values
    ('04',    timestamptz '2026-12-17 20:00:00-06'),
    ('SV-01', timestamptz '2026-12-17 20:00:00-06'),
    ('05',    timestamptz '2026-12-18 20:00:00-06'),
    ('SV-02', timestamptz '2026-12-18 20:00:00-06'),
    ('06',    timestamptz '2026-12-19 20:00:00-06'),
    ('SV-03', timestamptz '2026-12-19 20:00:00-06'),
    ('C3',    timestamptz '2026-12-20 20:00:00-06'),
    ('SV-04', timestamptz '2026-12-20 20:00:00-06'),
    ('SV-05', timestamptz '2026-12-21 20:00:00-06'),
    ('SV-06', timestamptz '2026-12-22 20:00:00-06'),
    ('SV-07', timestamptz '2026-12-23 20:00:00-06')
)
update content_publications p
   set scheduled_at = plan.new_scheduled_at,
       status = 'pending',
       approved = true,
       approved_by = 'marco (reprogramación 17 dic)',
       approved_at = now(),
       updated_at = now(),
       locked_until = null,
       error = null
  from plan
 where p.canonical_org_id = 'pandoras'
   and p.series = plan.series
   and p.status in ('skipped', 'pending');

-- Guardas: exactamente 11 piezas activas en el bloque y sin duplicados de serie.
do $$
declare
  active int;
begin
  select count(*) into active
    from content_publications
   where canonical_org_id = 'pandoras'
     and status = 'pending'
     and approved = true
     and series in ('04','05','06','C3','SV-01','SV-02','SV-03','SV-04','SV-05','SV-06','SV-07');
  if active <> 11 then
    raise exception 'esperaba 11 piezas reprogramadas activas, hay %', active;
  end if;
end $$;

commit;

select series, title, kind,
       to_char(scheduled_at at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI') as cdmx,
       status, approved, approved_by
  from content_publications
 where canonical_org_id = 'pandoras'
   and series in ('04','05','06','C3','SV-01','SV-02','SV-03','SV-04','SV-05','SV-06','SV-07')
 order by scheduled_at, series;
