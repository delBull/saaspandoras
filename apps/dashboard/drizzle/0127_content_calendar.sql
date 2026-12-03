-- Calendario editorial por tenant (fuente: planes de contenido como
-- src/lib/content/snarai-calendar.ts). Aditivo: no toca tablas existentes.
CREATE TABLE IF NOT EXISTS "content_calendar_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" varchar(120) NOT NULL,
  "project_id" integer,
  "calendar_key" varchar(120) NOT NULL,
  "day_index" integer NOT NULL,
  "scheduled_for" date NOT NULL,
  "channel" varchar(32) NOT NULL,
  "format" varchar(32) NOT NULL,
  "series_no" varchar(16),
  "title" varchar(200) NOT NULL,
  "hook" text,
  "mechanic" varchar(32) NOT NULL DEFAULT 'none',
  "status" varchar(24) NOT NULL DEFAULT 'DRAFT',
  "duration_seconds" integer,
  "cover_variant" varchar(24),
  "beats" jsonb,
  "is_produced" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "content_calendar_items_slot_idx"
  ON "content_calendar_items" ("calendar_key", "channel", "format", "day_index");

CREATE INDEX IF NOT EXISTS "content_calendar_items_org_date_idx"
  ON "content_calendar_items" ("organization_id", "scheduled_for");
