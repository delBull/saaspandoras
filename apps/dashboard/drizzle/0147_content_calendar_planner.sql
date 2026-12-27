-- Planner editorial como fuente única en `content_calendar_items`.
-- Aditivo: agrega columnas y permite piezas sin fecha (antes sólo planner.json).
ALTER TABLE "content_calendar_items"
  ADD COLUMN IF NOT EXISTS "account" varchar(160),
  ADD COLUMN IF NOT EXISTS "lane" varchar(32),
  ADD COLUMN IF NOT EXISTS "pillar" varchar(160),
  ADD COLUMN IF NOT EXISTS "season" varchar(200),
  ADD COLUMN IF NOT EXISTS "copy" text,
  ADD COLUMN IF NOT EXISTS "url" text,
  ADD COLUMN IF NOT EXISTS "notes" text,
  ADD COLUMN IF NOT EXISTS "media" jsonb,
  ADD COLUMN IF NOT EXISTS "source" varchar(64),
  ADD COLUMN IF NOT EXISTS "external_id" varchar(160);

ALTER TABLE "content_calendar_items"
  ALTER COLUMN "scheduled_for" DROP NOT NULL;

-- Idempotencia del seed del planner: un registro por organización + id legado.
-- Postgres permite múltiples NULL en un índice único, así que las filas del
-- calendario existente (sin external_id) no colisionan.
CREATE UNIQUE INDEX IF NOT EXISTS "content_calendar_items_org_external_idx"
  ON "content_calendar_items" ("organization_id", "external_id");

CREATE INDEX IF NOT EXISTS "content_calendar_items_org_source_idx"
  ON "content_calendar_items" ("organization_id", "source");
