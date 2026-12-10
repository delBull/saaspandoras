import { describe, expect, it } from "vitest";
import {
  BUSINESS_TIMEZONE,
  isWeekendIn,
  localDateKey,
  localPartsIn,
  nextBusinessDayStart,
  nextWeekdayAt,
} from "../business-week";

/**
 * El día se decide en `America/Mexico_City`, no en UTC.
 *
 * Cada caso fija un instante UTC concreto y comprueba el día local. Los tests
 * fallan si alguien cambia la zona, usa `getDay()` del servidor o suma 7×24 h
 * para caer en el mismo día de la semana.
 */

// Sábado 12 dic 2026 · 14:45 CDMX
const SATURDAY_AFTERNOON = new Date("2026-12-12T20:45:00.000Z");
// Sábado 12 dic 2026 · 23:59 CDMX (ya es domingo en UTC)
const SATURDAY_LAST_MINUTE = new Date("2026-12-13T05:59:00.000Z");
// Domingo 13 dic 2026 · 00:00 CDMX
const SUNDAY_MIDNIGHT = new Date("2026-12-13T06:00:00.000Z");
// Lunes 14 dic 2026 · 00:00 CDMX
const MONDAY_MIDNIGHT = new Date("2026-12-14T06:00:00.000Z");
// Viernes 11 dic 2026 · 14:00 CDMX
const FRIDAY_AFTERNOON = new Date("2026-12-11T20:00:00.000Z");

describe("semana de negocio · dónde cae el día", () => {
  it("usa la zona de negocio del ecosistema", () => {
    expect(BUSINESS_TIMEZONE).toBe("America/Mexico_City");
  });

  it("un sábado por la tarde en CDMX es fin de semana (aunque en UTC siga siendo sábado)", () => {
    expect(isWeekendIn(SATURDAY_AFTERNOON)).toBe(true);
    expect(localDateKey(SATURDAY_AFTERNOON)).toBe("2026-12-12");
    expect(localPartsIn(SATURDAY_AFTERNOON).weekday).toBe(6);
  });

  it("las 23:59 del sábado en CDMX siguen siendo sábado, no domingo", () => {
    expect(localDateKey(SATURDAY_LAST_MINUTE)).toBe("2026-12-12");
    expect(isWeekendIn(SATURDAY_LAST_MINUTE)).toBe(true);
  });

  it("la medianoche del domingo en CDMX ya es domingo", () => {
    expect(localDateKey(SUNDAY_MIDNIGHT)).toBe("2026-12-13");
    expect(localPartsIn(SUNDAY_MIDNIGHT).weekday).toBe(7);
    expect(isWeekendIn(SUNDAY_MIDNIGHT)).toBe(true);
  });

  it("el lunes 00:00 en CDMX ya no es fin de semana", () => {
    expect(isWeekendIn(MONDAY_MIDNIGHT)).toBe(false);
    expect(localPartsIn(MONDAY_MIDNIGHT).weekday).toBe(1);
  });

  it("un viernes no es fin de semana", () => {
    expect(isWeekendIn(FRIDAY_AFTERNOON)).toBe(false);
  });
});

describe("semana de negocio · franjas", () => {
  it("la pregunta abierta cae el sábado 21:00 CDMX de esta semana", () => {
    // Sábado 21:00 CDMX = domingo 03:00 UTC.
    expect(nextWeekdayAt(SATURDAY_AFTERNOON, 6, 21, 0).toISOString()).toBe(
      "2026-12-13T03:00:00.000Z",
    );
  });

  it("si la franja del sábado ya pasó, va al sábado siguiente", () => {
    // Domingo 08:00 CDMX → sábado 19 dic 21:00 CDMX.
    const sundayMorning = new Date("2026-12-13T14:00:00.000Z");
    expect(nextWeekdayAt(sundayMorning, 6, 21, 0).toISOString()).toBe(
      "2026-12-20T03:00:00.000Z",
    );
  });

  it("la reapertura es el lunes 00:00 CDMX", () => {
    expect(nextBusinessDayStart(SATURDAY_AFTERNOON).toISOString()).toBe(
      "2026-12-14T06:00:00.000Z",
    );
    expect(nextBusinessDayStart(SUNDAY_MIDNIGHT).toISOString()).toBe(
      "2026-12-14T06:00:00.000Z",
    );
  });
});

describe("semana de negocio · rotación semanal", () => {
  it("el reloj y la zona no cambian el día de una franja ya calculada", () => {
    const saturdayNight = nextWeekdayAt(SATURDAY_AFTERNOON, 6, 21, 0);
    expect(localPartsIn(saturdayNight).weekday).toBe(6);
    expect(localPartsIn(saturdayNight).hour).toBe(21);
    expect(localDateKey(saturdayNight)).toBe("2026-12-12");
  });

  it("dos sábados consecutivos son fechas locales distintas", () => {
    const first = nextWeekdayAt(SATURDAY_AFTERNOON, 6, 21, 0);
    const next = nextWeekdayAt(new Date(first.getTime() + 86_400_000), 6, 21, 0);
    expect(localDateKey(next)).toBe("2026-12-19");
  });
});
