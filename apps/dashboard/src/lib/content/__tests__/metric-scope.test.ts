import { describe, expect, it } from "vitest";
import {
  coverageLabel,
  summarizeScopedMetrics,
  type ScopedMetricRow,
} from "../metric-scope";

/**
 * El resumen semanal no suma ventanas: una pieza, un valor.
 *
 * `content_metrics` guarda 24/72/168 h de la MISMA pieza. Si alguien vuelve a
 * `sum()` sobre la tabla, el alcance se multiplica por tres y este archivo
 * falla: es el caso 17 + 17 + 3 = 37 con alcance real 20.
 */

const METRICS = ["reach", "saves", "shares"] as const;

const row = (
  pieceId: string,
  windowHours: number,
  reach: number | null,
  saves: number | null = null,
  shares: number | null = null,
): ScopedMetricRow => ({
  pieceId,
  windowHours,
  values: { reach, saves, shares },
});

describe("alcance por pieza · la ventana más lejana con dato", () => {
  it("tres filas de la misma pieza en ventanas distintas no se suman", () => {
    const summary = summarizeScopedMetrics(
      [row("pieza-a", 24, 17, 1), row("pieza-a", 72, 17, 1), row("pieza-a", 168, 21, 2)],
      METRICS,
    );

    // La suma plana daría 55 de alcance y 4 guardados para una sola pieza.
    expect(summary.pieces).toBe(1);
    expect(summary.totals.reach).toBe(21);
    expect(summary.totals.saves).toBe(2);
    expect(summary.coverage.reach).toBe(1);
  });

  it("el caso real del resumen: 17 + 17 + 3 deja de ser 37", () => {
    const summary = summarizeScopedMetrics(
      [
        row("pieza-10", 24, 17, 1, 0),
        row("pieza-10", 72, 17, 1, 0),
        row("pieza-m1", 24, 3, 4, 0),
        row("pieza-s02", 24, null),
      ],
      METRICS,
    );

    expect(summary.pieces).toBe(3);
    // 17 (ventana 72 de la pieza 10) + 3 (pieza m1) + nada de la s02.
    expect(summary.totals.reach).toBe(20);
    expect(summary.coverage.reach).toBe(2);
    expect(coverageLabel(summary.coverage.reach ?? 0, summary.pieces)).toBe(" (2/3 piezas)");
    // Guardados sólo existen en dos piezas: el total es 5, no 6 ni 0.
    expect(summary.totals.saves).toBe(5);
  });

  it("una ventana sin dato no borra la lectura anterior de la misma pieza", () => {
    const summary = summarizeScopedMetrics([row("pieza-a", 72, 17), row("pieza-a", 168, null)], METRICS);

    expect(summary.totals.reach).toBe(17);
    expect(summary.coverage.reach).toBe(1);
  });

  it("sin dato no hay 0: el total queda en null y el resumen imprime «—»", () => {
    const summary = summarizeScopedMetrics([row("pieza-a", 24, null), row("pieza-b", 24, null)], METRICS);

    expect(summary.pieces).toBe(2);
    expect(summary.totals.reach).toBeNull();
    expect(summary.totals.saves).toBeNull();
    expect(summary.coverage.reach).toBe(0);
    // Cobertura cero no se anota: el «—» ya lo dice.
    expect(coverageLabel(0, summary.pieces)).toBe("");
  });

  it("cada pieza aporta una sola vez, aunque la corrida la haya leído tres veces", () => {
    const rows: ScopedMetricRow[] = [];
    for (const window of [24, 72, 168]) {
      rows.push(row("pieza-a", window, 10), row("pieza-b", window, 4));
    }
    const summary = summarizeScopedMetrics(rows, METRICS);

    expect(summary.totals.reach).toBe(14);
    expect(summary.coverage.reach).toBe(2);
  });

  it("sin filas devuelve alcance null, no cero", () => {
    const summary = summarizeScopedMetrics([], METRICS);

    expect(summary.pieces).toBe(0);
    expect(summary.totals.reach).toBeNull();
    expect(summary.coverage.reach).toBe(0);
  });
});

describe("cobertura legible", () => {
  it("anota sólo cuando es parcial", () => {
    expect(coverageLabel(3, 5)).toBe(" (3/5 piezas)");
    expect(coverageLabel(5, 5)).toBe("");
    expect(coverageLabel(0, 5)).toBe("");
    expect(coverageLabel(1, 1)).toBe("");
  });

  it("acepta otra unidad para el resumen de X", () => {
    expect(coverageLabel(2, 4, "posts")).toBe(" (2/4 posts)");
  });
});
