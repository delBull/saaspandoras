import {pgTable, uuid, varchar, integer, date, timestamp, jsonb, text, boolean} from 'drizzle-orm/pg-core';

/**
 * Calendario editorial por tenant.
 *
 * Una fila = una pieza planificada (reel, carrusel, historia o estático) en un
 * día concreto. `calendar_key` agrupa el plan completo, así un tenant puede
 * tener calendarios de 30, 60 o 90 días sin mezclarlos.
 *
 * El contenido del plan vive en código (`src/lib/content/<tenant>-calendar.ts`)
 * y se copia aquí con un seed; esta tabla es la vista que consume el portal.
 */
export const contentCalendarItems = pgTable('content_calendar_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: varchar('organization_id', {length: 120}).notNull(),
  projectId: integer('project_id'),
  calendarKey: varchar('calendar_key', {length: 120}).notNull(),
  dayIndex: integer('day_index').notNull(),
  scheduledFor: date('scheduled_for'),
  channel: varchar('channel', {length: 32}).notNull(),
  format: varchar('format', {length: 32}).notNull(),
  seriesNo: varchar('series_no', {length: 16}),
  title: varchar('title', {length: 200}).notNull(),
  hook: text('hook'),
  mechanic: varchar('mechanic', {length: 32}).notNull().default('none'),
  status: varchar('status', {length: 24}).notNull().default('DRAFT'),
  durationSeconds: integer('duration_seconds'),
  coverVariant: varchar('cover_variant', {length: 24}),
  beats: jsonb('beats'),
  isProduced: boolean('is_produced').notNull().default(false),
  publishConfig: jsonb('publish_config'),
  // Campos del planner editorial (single source): antes vivían en planner.json.
  account: varchar('account', {length: 160}),
  lane: varchar('lane', {length: 32}),
  pillar: varchar('pillar', {length: 160}),
  season: varchar('season', {length: 200}),
  copy: text('copy'),
  url: text('url'),
  notes: text('notes'),
  media: jsonb('media'),
  source: varchar('source', {length: 64}),
  externalId: varchar('external_id', {length: 160}),
  createdAt: timestamp('created_at', {withTimezone: true}).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', {withTimezone: true}).notNull().defaultNow(),
});

export type ContentCalendarRow = typeof contentCalendarItems.$inferSelect;
