import { describe, expect, it } from "vitest";
import {
  selectTopicsForRun,
  SNARAI_OPEN_QUESTION,
  SNARAI_TOPICS,
  SNARAI_WEEKEND_TOPICS,
  topicsFor,
} from "../topic-bank";

/**
 * El banco decide qué tema se puede usar cada día.
 *
 * Estos tests fallan si alguien quita `weekendOnly`, si los seis temas del
 * dueño de negocio pierden su `evidence`, o si el generador deja de priorizar
 * el fin de semana.
 */

const WEEKEND_IDS = [
  "excedente-parado",
  "dinero-que-no-trabaja",
  "local-comercial-vs-derecho",
  "negocio-activo-concentrado",
  "decision-postergada",
  "caja-no-es-patrimonio",
];

describe("banco de temas · seis tesis del dueño de negocio", () => {
  it("hay exactamente seis y son las esperadas", () => {
    expect(SNARAI_WEEKEND_TOPICS).toHaveLength(6);
    expect(SNARAI_WEEKEND_TOPICS.map((topic) => topic.id)).toEqual(WEEKEND_IDS);
  });

  it("cada una es de fin de semana y trae evidencia real", () => {
    for (const topic of SNARAI_WEEKEND_TOPICS) {
      expect(topic.weekendOnly).toBe(true);
      expect(topic.thesis.length).toBeGreaterThan(40);
      // La evidencia apunta a una pieza o documento existente del repo.
      expect(topic.evidence.length).toBeGreaterThan(20);
      expect(topic.evidence).toMatch(/docs\/|tanda-c|Reel|Carrusel|Deal Room|Dossier|Calendario/);
    }
  });

  it("la pieza semanal es una pregunta abierta, sólo sábado y sin venta", () => {
    expect(SNARAI_OPEN_QUESTION.format).toBe("open_question");
    expect(SNARAI_OPEN_QUESTION.weekendOnly).toBe(true);
    expect(SNARAI_OPEN_QUESTION.slot).toBe("saturday_night");
    expect(SNARAI_OPEN_QUESTION.variants).toHaveLength(6);
  });

  it("el banco de entre semana no cambia", () => {
    expect(SNARAI_TOPICS).toHaveLength(18);
    expect(SNARAI_TOPICS.every((topic) => topic.weekendOnly !== true)).toBe(true);
  });
});

describe("banco de temas · qué entra cada día", () => {
  const bank = topicsFor("snarai");

  it("snarai entrega el banco completo (entre semana + fin de semana + pieza)", () => {
    expect(bank).toHaveLength(18 + 6 + 1);
    expect(bank.some((topic) => topic.id === "pregunta-abierta")).toBe(true);
  });

  it("entre semana los temas de fin de semana no se usan", () => {
    const weekday = selectTopicsForRun(bank, { weekend: false });
    expect(weekday.some((topic) => topic.weekendOnly === true)).toBe(false);
    expect(weekday).toHaveLength(18);
  });

  it("el fin de semana pone primero la pieza de franja fija y luego los seis temas", () => {
    const weekend = selectTopicsForRun(bank, { weekend: true });
    expect(weekend).toHaveLength(bank.length);
    // La pregunta abierta tiene franja propia: no puede quedar fuera del lote.
    expect(weekend.slice(0, 7).map((topic) => topic.id)).toEqual([
      "pregunta-abierta",
      ...WEEKEND_IDS,
    ]);
  });

  it("un tenant sin banco curado sigue sin temas", () => {
    expect(topicsFor("otro-tenant")).toEqual([]);
  });
});
