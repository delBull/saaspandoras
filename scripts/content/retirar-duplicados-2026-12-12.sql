-- Retiro reversible de piezas duplicadas (veredicto RETIRAR de docs/AUDITORIA-CONTENIDO.md)
-- Fecha: 2026-12-12 · Org: pandoras
--
-- Criterio: `status = 'skipped'` + `approved = false`.
--   * `skipped` es un valor permitido por ambos CHECK de la tabla
--     (content_publications_status_check y x_posts_status_check).
--   * Los dos publicadores (apps/dashboard/src/lib/content/publisher.ts y
--     x-publisher.ts) exigen `status = 'pending' AND approved = true`;
--     con cualquiera de las dos condiciones apagadas la pieza no sale.
--   * No se borra ninguna fila ni se reescribe el copy (x_posts usa `text`,
--     no `caption`; mutar la copy complicaba la reversión).
--   * No se tocan las piezas `published` (8 de IG y 9 de X): todas ellas
--     pertenecen al veredicto PUBLICAR salvo X01-X09, que se dejan intactas
--     por la regla "no tocar publicadas".
--
-- Reversión exacta: scripts/content/revertir-duplicados-2026-12-12.sql
--
-- Uso:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/content/retirar-duplicados-2026-12-12.sql

\set ON_ERROR_STOP on
begin;

with objetivo(plataforma, series) as (
  values
    -- content_publications · reels (13)
    ('ig', '04'), ('ig', '05'), ('ig', '06'), ('ig', '12'), ('ig', '15'), ('ig', '16'), ('ig', '18'),
    ('ig', 'tanda-a-reel-03'),
    ('ig', 'tanda-a2-reel-02'), ('ig', 'tanda-a2-reel-03'), ('ig', 'tanda-a2-reel-04'), ('ig', 'tanda-a2-reel-05'),
    ('ig', 'tanda-e-especial-corto'),
    -- content_publications · carruseles (2)
    ('ig', 'C2'), ('ig', 'C3'),
    -- content_publications · historias (19)
    ('ig', 'SV-01'), ('ig', 'SV-02'), ('ig', 'SV-03'), ('ig', 'SV-04'), ('ig', 'SV-05'), ('ig', 'SV-06'),
    ('ig', 'SV-07'), ('ig', 'SV-08'), ('ig', 'SV-09'), ('ig', 'SV-10'), ('ig', 'SV-12'),
    ('ig', 'SER-serie-c4-niveles-02'), ('ig', 'SER-serie-c4-niveles-05'), ('ig', 'SER-serie-c4-niveles-08'),
    ('ig', 'SER-serie-c5-plano-03'), ('ig', 'SER-serie-c5-plano-04'),
    ('ig', 'tanda-d-extra-01'), ('ig', 'tanda-d-extra-02'), ('ig', 'tanda-d-extra-03'),
    -- x_posts (41)
    ('x', 'X10'), ('x', 'X11'), ('x', 'X12'), ('x', 'X13'), ('x', 'X14'), ('x', 'X15'), ('x', 'X16'),
    ('x', 'X17'), ('x', 'X18'), ('x', 'X19'), ('x', 'X20'),
    ('x', 'x-manual-11-el-ano-completo'), ('x', 'x-manual-20-derecho-con-fechas'),
    ('x', 'x-manual-22-bucerias-temporada'),
    ('x', 'tanda-c-post-01'), ('x', 'tanda-c-post-02'), ('x', 'tanda-c-post-03'), ('x', 'tanda-c-post-04'),
    ('x', 'tanda-c-post-05'), ('x', 'tanda-c-post-06'), ('x', 'tanda-c-post-07'), ('x', 'tanda-c-post-08'),
    ('x', 'tanda-c-post-09'), ('x', 'tanda-c-post-10'), ('x', 'tanda-c-post-11'), ('x', 'tanda-c-post-12'),
    ('x', 'tanda-c-post-13'), ('x', 'tanda-c-post-14'), ('x', 'tanda-c-post-15'), ('x', 'tanda-c-post-16'),
    ('x', 'tanda-c-post-17'), ('x', 'tanda-c-post-18'), ('x', 'tanda-c-post-19'), ('x', 'tanda-c-post-20'),
    ('x', 'tanda-c-post-21'),
    ('x', 'tanda-c2-01'), ('x', 'tanda-c2-02'), ('x', 'tanda-c2-03'), ('x', 'tanda-c2-04'),
    ('x', 'tanda-c2-05'), ('x', 'tanda-c2-06')
),
ig as (
  update content_publications p
     set status = 'skipped',
         approved = false,
         updated_at = now()
    from objetivo o
   where o.plataforma = 'ig'
     and p.series = o.series
     and p.canonical_org_id = 'pandoras'
     and p.status = 'pending'
  returning p.series
),
x as (
  update x_posts p
     set status = 'skipped',
         approved = false,
         updated_at = now()
    from objetivo o
   where o.plataforma = 'x'
     and p.series = o.series
     and p.canonical_org_id = 'pandoras'
     and p.status = 'pending'
  returning p.series
)
select (select count(*) from ig) as ig_retiradas,
       (select count(*) from x)  as x_retiradas;

-- Guardas de integridad: 34 de IG y 41 de X quedan en skipped, 0 publicadas
-- dentro del conjunto objetivo. Falla la transacción si algo no cuadra.
do $$
declare
  ig_skipped int;
  x_skipped int;
  publicadas int;
begin
  select count(*) into ig_skipped
    from content_publications p
   where p.canonical_org_id = 'pandoras'
     and p.status = 'skipped'
     and p.series in ('04','05','06','12','15','16','18','tanda-a-reel-03',
                      'tanda-a2-reel-02','tanda-a2-reel-03','tanda-a2-reel-04','tanda-a2-reel-05',
                      'tanda-e-especial-corto','C2','C3',
                      'SV-01','SV-02','SV-03','SV-04','SV-05','SV-06','SV-07','SV-08','SV-09','SV-10','SV-12',
                      'SER-serie-c4-niveles-02','SER-serie-c4-niveles-05','SER-serie-c4-niveles-08',
                      'SER-serie-c5-plano-03','SER-serie-c5-plano-04',
                      'tanda-d-extra-01','tanda-d-extra-02','tanda-d-extra-03');
  select count(*) into x_skipped
    from x_posts p
   where p.canonical_org_id = 'pandoras'
     and p.status = 'skipped'
     and p.series in ('X10','X11','X12','X13','X14','X15','X16','X17','X18','X19','X20',
                      'x-manual-11-el-ano-completo','x-manual-20-derecho-con-fechas',
                      'x-manual-22-bucerias-temporada',
                      'tanda-c-post-01','tanda-c-post-02','tanda-c-post-03','tanda-c-post-04',
                      'tanda-c-post-05','tanda-c-post-06','tanda-c-post-07','tanda-c-post-08',
                      'tanda-c-post-09','tanda-c-post-10','tanda-c-post-11','tanda-c-post-12',
                      'tanda-c-post-13','tanda-c-post-14','tanda-c-post-15','tanda-c-post-16',
                      'tanda-c-post-17','tanda-c-post-18','tanda-c-post-19','tanda-c-post-20',
                      'tanda-c-post-21','tanda-c2-01','tanda-c2-02','tanda-c2-03','tanda-c2-04',
                      'tanda-c2-05','tanda-c2-06');
  select count(*) into publicadas
    from content_publications
   where canonical_org_id = 'pandoras' and status = 'published';
  if ig_skipped <> 34 then
    raise exception 'esperaba 34 skipped en content_publications, hay %', ig_skipped;
  end if;
  if x_skipped <> 41 then
    raise exception 'esperaba 41 skipped en x_posts, hay %', x_skipped;
  end if;
  if publicadas <> 8 then
    raise exception 'cambió el número de publicadas en content_publications: %', publicadas;
  end if;
end $$;

commit;
