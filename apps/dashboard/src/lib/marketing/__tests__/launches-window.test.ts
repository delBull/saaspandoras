import { describe, it, expect } from "vitest";
import { reminderWindow } from "../launches";

describe("⏰ Ventana de recordatorios de lanzamientos", () => {
  it("LW-01: 24 h cubre (23h, 24h] con cron horario", () => {
    expect(reminderWindow(24)).toEqual({ minExclusiveHours: 23, maxInclusiveHours: 24 });
  });

  it("LW-02: 1 h cubre (0h, 1h] y no pierde eventos en :30", () => {
    expect(reminderWindow(1)).toEqual({ minExclusiveHours: 0, maxInclusiveHours: 1 });
  });

  it("LW-03: rechaza ventanas inválidas", () => {
    expect(() => reminderWindow(0)).toThrow();
    expect(() => reminderWindow(Number.NaN)).toThrow();
  });
});

import { isOverdueNoticeDue } from "../launches";

describe("⏰ Aviso de vencido sin repetición", () => {
  it("LW-04: sin marca previa, el evento vencido es elegible una vez", () => {
    expect(isOverdueNoticeDue({})).toBe(true);
    expect(isOverdueNoticeDue({ notified_at: { "24h": "2026-12-16T21:17:35.997Z" } })).toBe(true);
  });

  it("LW-05: una vez enviado el aviso de vencido, no se vuelve a enviar", () => {
    expect(isOverdueNoticeDue({ notified_at: { overdue: "2026-12-18T10:00:00.000Z" } })).toBe(false);
  });

  it("LW-06: payload vacío o nulo se trata como no notificado", () => {
    expect(isOverdueNoticeDue(null)).toBe(true);
    expect(isOverdueNoticeDue(undefined)).toBe(true);
  });
});
