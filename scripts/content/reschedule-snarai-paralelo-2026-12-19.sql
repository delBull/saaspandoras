-- Reubicación del camino paralelo dual: de 11 ene - 4 mar a 20 dic - 19 ene 2027.
-- Motivo: que el camino corra verdaderamente en paralelo a la cola actual desde hoy.
-- Regla: base 20:00 CDMX; paralelo 11:00/16:00 con rotación por bloque de 4 pares.
-- Sólo cambia scheduled_at; status/approved/approved_by no se tocan.

begin;

update content_publications p
set scheduled_at = v.ts, updated_at = now()
from (values
  ('PA01', timestamptz '2026-12-20 11:00:00-06'),
  ('PB01', timestamptz '2026-12-22 16:00:00-06'),
  ('PA02', timestamptz '2026-12-24 11:00:00-06'),
  ('PB02', timestamptz '2026-12-26 16:00:00-06'),
  ('PA03', timestamptz '2026-12-28 11:00:00-06'),
  ('PB03', timestamptz '2026-12-30 16:00:00-06'),
  ('PA04', timestamptz '2027-01-01 11:00:00-06'),
  ('PB04', timestamptz '2027-01-03 16:00:00-06'),
  ('PA05', timestamptz '2027-01-05 16:00:00-06'),
  ('PB05', timestamptz '2027-01-07 11:00:00-06'),
  ('PA06', timestamptz '2027-01-09 16:00:00-06'),
  ('PB06', timestamptz '2027-01-11 11:00:00-06'),
  ('PA07', timestamptz '2027-01-13 16:00:00-06'),
  ('PB07', timestamptz '2027-01-15 11:00:00-06'),
  ('PA08', timestamptz '2027-01-17 16:00:00-06'),
  ('PB08', timestamptz '2027-01-19 11:00:00-06')
) as v(series, ts)
where p.canonical_org_id = 'snarai'
  and p.series = v.series
  and p.status = 'pending'
  and p.approved = true;

update content_calendar_items c
set scheduled_for = v.d::date,
    publish_config = jsonb_set(coalesce(c.publish_config, '{}'::jsonb), '{style,planned_time_cdmx}', to_jsonb(v.t)),
    updated_at = now()
from (values
  ('PA01','2026-12-20','11:00'),
  ('PB01','2026-12-22','16:00'),
  ('PA02','2026-12-24','11:00'),
  ('PB02','2026-12-26','16:00'),
  ('PA03','2026-12-28','11:00'),
  ('PB03','2026-12-30','16:00'),
  ('PA04','2027-01-01','11:00'),
  ('PB04','2027-01-03','16:00'),
  ('PA05','2027-01-05','16:00'),
  ('PB05','2027-01-07','11:00'),
  ('PA06','2027-01-09','16:00'),
  ('PB06','2027-01-11','11:00'),
  ('PA07','2027-01-13','16:00'),
  ('PB07','2027-01-15','11:00'),
  ('PA08','2027-01-17','16:00'),
  ('PB08','2027-01-19','11:00')
) as v(series, d, t)
where c.calendar_key = 'snarai-paralelo-2027'
  and c.series_no = v.series;

commit;
