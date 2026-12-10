-- 0114 · País/estado del prospecto (deuda de datos del copy adaptado)
-- Aditiva e idempotente. No modifica filas existentes: las que no tengan el
-- dato en `raw` se quedan nulas. Se usa `add column if not exists` porque el
-- esquema de producción se aplica también desde el runner (`ensureProspectGeo`).
--
-- `country` y `state` son de la oficina principal tal como los publica la
-- fuente (Form ADV `MainAddr`, Form D `stateOrCountry`). Deciden el **idioma**
-- del copy (US/CA → en, MX/LATAM → es); nunca la región del activo.
-- El backfill sólo copia lo que ya esté en `raw`; no inventa país ni estado.

ALTER TABLE IF EXISTS "nexus_prospects"
  ADD COLUMN IF NOT EXISTS "country" varchar(64);

ALTER TABLE IF EXISTS "nexus_prospects"
  ADD COLUMN IF NOT EXISTS "state" varchar(64);

-- Backfill honesto: únicamente claves que ya existan en `raw`.
UPDATE "nexus_prospects"
   SET "country" = nullif(trim(raw->>'country'), '')
 WHERE "country" IS NULL
   AND raw ? 'country';

UPDATE "nexus_prospects"
   SET "state" = nullif(trim(raw->>'state'), '')
 WHERE "state" IS NULL
   AND raw ? 'state';
