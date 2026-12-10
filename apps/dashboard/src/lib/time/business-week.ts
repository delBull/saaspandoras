/**
 * ⏱️ Semana de negocio en `America/Mexico_City`
 *
 * Un solo lugar decide **qué día es** para el sistema. Lo usan dos consumidores
 * con la misma necesidad y distinto motivo:
 *
 *  - el candado de fin de semana del contacto institucional
 *    (`lib/outreach/weekend.ts`): sábado y domingo no se prepara ni se envía
 *    correo a un family office;
 *  - la selección de temas del generador de contenido
 *    (`lib/content/topic-bank.ts`): las tesis de fin de semana sólo salen esos
 *    dos días y la pregunta abierta va al sábado por la noche.
 *
 * Reglas:
 *  - la zona es la de negocio (`BUSINESS_TIMEZONE`, ya definida en
 *    `lib/reporting/period.ts`): no se crea una segunda verdad horaria;
 *  - **no se asume UTC ni un offset fijo**: el día y el offset se calculan con
 *    `Intl` para el instante concreto. México no aplica horario de verano desde
 *    2022, pero el cálculo no depende de eso;
 *  - las funciones son puras: reciben el instante, no leen el reloj. Quien
 *    llama decide cuál es «ahora», y por eso se puede probar un sábado.
 */

import { BUSINESS_TIMEZONE } from "@/lib/reporting/period";

export { BUSINESS_TIMEZONE };

/** Día de la semana ISO: 1 = lunes … 7 = domingo. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface LocalParts {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31 */
  day: number;
  /** 1 = lunes … 7 = domingo */
  weekday: IsoWeekday;
  hour: number;
  minute: number;
}

const WEEKDAY_BY_NAME: Record<string, IsoWeekday> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

/** Componentes locales del instante en la zona dada. */
export function localPartsIn(
  instant: Date,
  timeZone: string = BUSINESS_TIMEZONE,
): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(instant);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const rawHour = Number(get("hour"));

  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: WEEKDAY_BY_NAME[get("weekday")] ?? 1,
    // `hour12: false` puede devolver 24 a medianoche en algunos ICU.
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(get("minute")),
  };
}

/** `true` si en la zona de negocio es sábado o domingo. */
export function isWeekendIn(
  instant: Date,
  timeZone: string = BUSINESS_TIMEZONE,
): boolean {
  const { weekday } = localPartsIn(instant, timeZone);
  return weekday === 6 || weekday === 7;
}

/** Fecha local de negocio como `YYYY-MM-DD` (para reportes y respuestas). */
export function localDateKey(
  instant: Date,
  timeZone: string = BUSINESS_TIMEZONE,
): string {
  const { year, month, day } = localPartsIn(instant, timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Offset (minutos) de la zona respecto a UTC en el instante dado. */
function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  const hour = get("hour") === 24 ? 0 : get("hour");

  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), hour, get("minute"), get("second"));
  return Math.round((asUtc - instant.getTime()) / 60000);
}

/** Instante UTC de la medianoche local de una fecha. */
function localMidnightUtc(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const offset = zoneOffsetMinutes(guess, timeZone);
  return new Date(guess.getTime() - offset * 60000);
}

/**
 * Próxima vez que en la zona de negocio sea `weekday` a `hour:minute`.
 *
 * Si hoy es ese día y la hora aún no pasó, devuelve hoy; si ya pasó, la semana
 * siguiente. La corrección de zona se hace sobre la fecha local concreta, no
 * sumando 7 días a un instante UTC: así el desfase no se arrastra.
 */
export function nextWeekdayAt(
  instant: Date,
  weekday: IsoWeekday,
  hour: number,
  minute = 0,
  timeZone: string = BUSINESS_TIMEZONE,
): Date {
  const local = localPartsIn(instant, timeZone);
  const daysAhead = (weekday - local.weekday + 7) % 7;
  const targetLocalDate = new Date(
    Date.UTC(local.year, local.month - 1, local.day + daysAhead),
  );
  const midnight = localMidnightUtc(
    targetLocalDate.getUTCFullYear(),
    targetLocalDate.getUTCMonth() + 1,
    targetLocalDate.getUTCDate(),
    timeZone,
  );

  const candidate = new Date(midnight.getTime() + (hour * 60 + minute) * 60000);
  if (candidate.getTime() <= instant.getTime()) {
    // Misma hora ya pasó: se recalcula desde la fecha local de la semana
    // siguiente, no sumando 7×24 h al instante (que cruzaría un cambio de
    // offset sin corregirlo).
    const nextLocalDate = new Date(
      Date.UTC(local.year, local.month - 1, local.day + daysAhead + 7),
    );
    const nextMidnight = localMidnightUtc(
      nextLocalDate.getUTCFullYear(),
      nextLocalDate.getUTCMonth() + 1,
      nextLocalDate.getUTCDate(),
      timeZone,
    );
    return new Date(nextMidnight.getTime() + (hour * 60 + minute) * 60000);
  }
  return candidate;
}

/**
 * Apertura del siguiente día hábil: lunes 00:00 de la zona de negocio.
 *
 * Es lo que se promete en un `WEEKEND_HOLD`: «se enviará el lunes». Si se llama
 * en lunes–viernes devuelve el lunes siguiente; el candado sólo lo usa en fin
 * de semana.
 */
export function nextBusinessDayStart(
  instant: Date,
  timeZone: string = BUSINESS_TIMEZONE,
): Date {
  return nextWeekdayAt(instant, 1, 0, 0, timeZone);
}
