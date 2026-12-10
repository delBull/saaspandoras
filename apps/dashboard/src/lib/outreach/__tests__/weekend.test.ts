import { describe, expect, it } from "vitest";
import {
  DEFAULT_ALLOW_WEEKEND,
  parseAllowWeekend,
  resolveOutreachWeekendPolicy,
  WEEKEND_HOLD_CODE,
  WEEKEND_SKIP,
  weekendDecision,
  weekendHoldMessage,
} from "../weekend";

/**
 * El candado es una decisión de calendario, no de copy.
 *
 * Estos tests fallan si alguien:
 *  - deja de leer `outreach.allowWeekend` (y el fin de semana se abre solo);
 *  - convierte la ausencia de configuración en permiso;
 *  - calcula el día en UTC en vez de en la zona de negocio.
 */

const SATURDAY = new Date("2026-12-12T20:45:00.000Z"); // sábado 14:45 CDMX
const SUNDAY = new Date("2026-12-13T16:00:00.000Z"); // domingo 10:00 CDMX
const MONDAY = new Date("2026-12-14T20:45:00.000Z"); // lunes 14:45 CDMX

const CLOSED = { allowWeekend: false, source: "default" } as const;
const OPEN = { allowWeekend: true, source: "tenant" } as const;

describe("outreach · política del tenant", () => {
  it("sin configuración el fin de semana está cerrado", () => {
    expect(DEFAULT_ALLOW_WEEKEND).toBe(false);
    expect(parseAllowWeekend(undefined)).toBeNull();
    expect(parseAllowWeekend(null)).toBeNull();
    expect(parseAllowWeekend("")).toBeNull();
  });

  it("lee booleanos y el texto que devuelve postgres", () => {
    expect(parseAllowWeekend(true)).toBe(true);
    expect(parseAllowWeekend(false)).toBe(false);
    expect(parseAllowWeekend("true")).toBe(true);
    expect(parseAllowWeekend(" FALSE ")).toBe(false);
  });

  it("un valor raro no se convierte en permiso ni en cierre inventado", () => {
    expect(parseAllowWeekend("sí")).toBeNull();
    expect(parseAllowWeekend(1)).toBeNull();
    expect(parseAllowWeekend({ allow: true })).toBeNull();
  });

  it("sin organización no se lee la configuración de otra", async () => {
    const policy = await resolveOutreachWeekendPolicy("  ");
    expect(policy).toEqual({ allowWeekend: false, source: "default" });
  });
});

describe("outreach · decisión de fin de semana", () => {
  it("el sábado con la política cerrada se detiene y dice cuándo vuelve", () => {
    const decision = weekendDecision({ policy: CLOSED, now: SATURDAY });
    expect(decision.held).toBe(true);
    expect(decision.date).toBe("2026-12-12");
    // Lunes 14 dic 00:00 CDMX.
    expect(decision.resumeAt).toBe("2026-12-14T06:00:00.000Z");
  });

  it("el domingo también se detiene", () => {
    expect(weekendDecision({ policy: CLOSED, now: SUNDAY }).held).toBe(true);
  });

  it("el lunes corre normal", () => {
    const decision = weekendDecision({ policy: CLOSED, now: MONDAY });
    expect(decision.held).toBe(false);
    expect(decision.resumeAt).toBeNull();
  });

  it("un tenant que abrió la política corre en fin de semana", () => {
    expect(weekendDecision({ policy: OPEN, now: SATURDAY }).held).toBe(false);
    expect(weekendDecision({ policy: OPEN, now: SUNDAY }).held).toBe(false);
  });

  it("el mensaje dice qué pasa y cuándo sale", () => {
    const decision = weekendDecision({ policy: CLOSED, now: SATURDAY });
    const message = weekendHoldMessage(decision.resumeAt);
    expect(message).toContain("Se enviará el lunes");
    expect(message).toContain("America/Mexico_City");
  });

  it("los códigos son estables: los consume la respuesta HTTP", () => {
    expect(WEEKEND_SKIP).toBe("WEEKEND");
    expect(WEEKEND_HOLD_CODE).toBe("WEEKEND_HOLD");
  });
});
