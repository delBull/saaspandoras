/**
 * 📐 Alcance real de una pieza: la ventana más lejana con dato, nunca la suma.
 *
 * `content_metrics` guarda **una fila por pieza y ventana** (24 / 72 / 168 h).
 * Las tres filas describen la misma pieza en tres momentos: no son tres piezas
 * ni tres audiencias. Sumarlas multiplica el alcance por el número de ventanas
 * (17 + 17 + 3 = 37 para tres piezas cuyo alcance real es 20).
 *
 * Aquí cada pieza aporta **un solo valor por métrica**: el de la ventana más
 * lejana que trae dato. Una ventana con `null` (la API no dio la métrica, o la
 * historia ya no existía) no borra la lectura anterior ni se convierte en 0.
 *
 * La cobertura viaja con el total: un alcance de 20 sobre 3 piezas del que sólo
 * 2 traen lectura se lee `20 (2/3 piezas)`, no `20`. Sin dato: `null`, que el
 * resumen imprime como «—».
 *
 * Vive fuera de la ruta para poder probarse sin base: el test de tres filas de
 * la misma pieza falla si alguien vuelve a sumar ventanas.
 */

export interface ScopedMetricRow {
  /** `content_publications.id` o `x_posts.id`: la pieza, no la fila de métrica. */
  pieceId: string;
  /** Ventana de captura: 24, 72 o 168 horas. */
  windowHours: number;
  /** Valor por métrica; `null` = la fuente no lo dio (UNKNOWN, no cero). */
  values: Readonly<Record<string, number | null>>;
}

export interface ScopedMetricSummary {
  /** Piezas distintas con al menos una fila en el alcance consultado. */
  pieces: number;
  /** Total por métrica; `null` cuando ninguna pieza trae el dato. */
  totals: Record<string, number | null>;
  /** Piezas que sí traen el dato, por métrica. */
  coverage: Record<string, number>;
}

/** La ventana elegida para una métrica de una pieza. */
interface ChosenValue {
  windowHours: number;
  value: number;
}

/**
 * Un valor por pieza y métrica: la ventana más lejana con dato.
 *
 * `unique (publication_id, window_hours)` impide dos filas de la misma ventana;
 * si llegaran, gana la primera (el orden lo decide la consulta).
 */
export function summarizeScopedMetrics(
  rows: readonly ScopedMetricRow[],
  metrics: readonly string[],
): ScopedMetricSummary {
  const pieces = new Set<string>();
  const best = new Map<string, Map<string, ChosenValue>>();

  for (const row of rows) {
    pieces.add(row.pieceId);
    for (const metric of metrics) {
      const value = row.values[metric];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      let perPiece = best.get(row.pieceId);
      if (!perPiece) {
        perPiece = new Map<string, ChosenValue>();
        best.set(row.pieceId, perPiece);
      }
      const current = perPiece.get(metric);
      if (!current || row.windowHours > current.windowHours) {
        perPiece.set(metric, { windowHours: row.windowHours, value });
      }
    }
  }

  const totals: Record<string, number | null> = {};
  const coverage: Record<string, number> = {};
  for (const metric of metrics) {
    let sum = 0;
    let counted = 0;
    for (const perPiece of best.values()) {
      const chosen = perPiece.get(metric);
      if (!chosen) continue;
      sum += chosen.value;
      counted++;
    }
    totals[metric] = counted > 0 ? sum : null;
    coverage[metric] = counted;
  }

  return { pieces: pieces.size, totals, coverage };
}

/**
 * Cobertura legible: cuántas piezas entraron en el total.
 *
 * Sólo se anota cuando es **parcial**: cobertura completa no necesita nota y
 * cobertura cero ya se ve en el «—» del total.
 */
export function coverageLabel(withData: number, pieces: number, unit = "piezas"): string {
  if (withData <= 0 || pieces <= 0 || withData >= pieces) return "";
  return ` (${withData}/${pieces} ${unit})`;
}
