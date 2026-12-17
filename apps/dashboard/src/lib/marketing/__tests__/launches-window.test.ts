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
