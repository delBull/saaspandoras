/**
 * 🌙 Pregunta abierta del sábado por la noche
 *
 * Pieza semanal con una sola regla: **sólo pregunta**. No vende, no pide
 * comentario, no manda a ningún lado. Es el cierre que ya usa un reel largo
 * (`docs/SNARAI-CONTENT-SYSTEM-2026-12.md` §2) llevado a X, donde una pregunta
 * honesta rinde más que un CTA.
 *
 * Decisiones que viven aquí y en ningún otro lado:
 *  - **rotación**: seis variantes, una por semana continua (no por número ISO:
 *    el año puede tener 53 semanas y dos variantes seguidas se repetirían al
 *    cruzar enero). No la elige el modelo —un modelo puede añadir un CTA sin
 *    querer— ni el azar —dos semanas seguidas con la misma pregunta se nota—;
 *  - **franja**: sábado 21:00 de la zona de negocio, cuando el dueño revisa el
 *    año y no cuando está en la oficina;
 *  - **serie**: `x-<tema>-<año>-<mes>-<día>`, la fecha local del sábado
 *    (`x-pregunta-abierta-2026-12-12`): única por semana y por año, así el
 *    `unique (canonical_org_id, series)` de `x_posts` no bloquea la rotación.
 */

import type { ContentTopic } from "@/lib/content/topic-bank";
import {
  BUSINESS_TIMEZONE,
  localPartsIn,
  nextWeekdayAt,
} from "@/lib/time/business-week";

/** Sábado 21:00 en la zona de negocio. */
export const OPEN_QUESTION_WEEKDAY = 6;
export const OPEN_QUESTION_HOUR = 21;
export const OPEN_QUESTION_MINUTE = 0;

/** Longitud propia de la pieza: una pregunta no cabe en el rango de una ficha. */
export const OPEN_QUESTION_MIN_LEN = 90;
export const OPEN_QUESTION_MAX_LEN = 260;

/** Frases que convierten una pregunta en un anuncio. Si aparecen, no entra. */
export const OPEN_QUESTION_CTA_TERMS = [
  'comenta',
  'escríbenos',
  'escíbenos',
  'link en bio',
  'manda un dm',
  'envía un dm',
  'whatsapp',
] as const;

export interface OpenQuestionPiece {
  topicId: string;
  /** 1–6, la variante que toca esta semana. */
  variant: number;
  /** Variantes disponibles en el banco. */
  rotations: number;
  text: string;
  series: string;
  scheduledAt: Date;
}

/** ¿El texto pide algo? Devuelve las frases encontradas (vacío = sólo pregunta). */
export function findSalesCta(text: string): string[] {
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return OPEN_QUESTION_CTA_TERMS.filter((term) => {
    const needle = term
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return normalized.includes(needle);
  });
}

/**
 * Pieza de la semana para `now`.
 *
 * Devuelve `null` si el tema no es una pregunta abierta o si no trae variantes:
 * el generador no inventa la pregunta.
 */
export function openQuestionPiece(
  topic: ContentTopic | null | undefined,
  now: Date,
  timeZone: string = BUSINESS_TIMEZONE,
): OpenQuestionPiece | null {
  if (!topic || topic.format !== 'open_question') return null;
  const variants = (topic.variants ?? []).map((variant) => variant.trim()).filter(Boolean);
  if (!variants.length) return null;

  const scheduledAt = nextWeekdayAt(
    now,
    OPEN_QUESTION_WEEKDAY,
    OPEN_QUESTION_HOUR,
    OPEN_QUESTION_MINUTE,
    timeZone,
  );
  // La rotación se cuenta en semanas continuas desde la época, no en números
  // ISO: el año puede tener 53 semanas y dos variantes seguidas se repetirían al
  // cruzar enero.
  const local = localPartsIn(scheduledAt, timeZone);
  const daySerial = Math.floor(Date.UTC(local.year, local.month - 1, local.day) / 86_400_000);
  const index = ((Math.floor(daySerial / 7) % variants.length) + variants.length) % variants.length;
  const text = variants[index]!;

  return {
    topicId: topic.id,
    variant: index + 1,
    rotations: variants.length,
    text,
    // Fecha local del sábado: única para siempre, así el `unique` de `x_posts`
    // no bloquea la rotación de un año con el siguiente.
    series: `x-${topic.id}-${String(local.year)}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`,
    scheduledAt,
  };
}
