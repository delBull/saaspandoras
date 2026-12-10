import { describe, expect, it } from "vitest";
import { draftCandidatesFor } from "../draft-generator";
import { selectTopicsForRun, topicsFor } from "../topic-bank";

/**
 * El generador no decide el tema: el día decide y el banco responde.
 *
 * Se prueba la construcción de candidatos —la misma función que usa
 * `generateXDrafts`— sin base ni modelo: si el generador deja de priorizar el
 * fin de semana, estos candidatos cambian y el test falla.
 */

const SATURDAY = new Date("2026-12-12T14:00:00.000Z"); // sábado 08:00 CDMX
const MONDAY = new Date("2026-12-14T14:00:00.000Z"); // lunes 08:00 CDMX

const bank = topicsFor("snarai");
const noSeriesUsed = new Set<string>();

describe("generador · el día elige los temas", () => {
  it("en sábado los primeros candidatos son la pieza semanal y los temas del dueño de negocio", () => {
    const runTopics = selectTopicsForRun(bank, { weekend: true });
    const candidates = draftCandidatesFor(runTopics, { now: SATURDAY, usedSeries: noSeriesUsed });

    expect(candidates[0]?.topic.id).toBe("pregunta-abierta");
    expect(candidates[0]?.piece?.series).toBe("x-pregunta-abierta-2026-12-12");
    expect(candidates[0]?.series).toBe(candidates[0]?.piece?.series);

    const topicOrder = candidates
      .slice(1)
      .map((candidate) => candidate.topic.id)
      .filter((id, index, all) => all.indexOf(id) === index)
      .slice(0, 6);
    expect(topicOrder).toEqual([
      "excedente-parado",
      "dinero-que-no-trabaja",
      "local-comercial-vs-derecho",
      "negocio-activo-concentrado",
      "decision-postergada",
      "caja-no-es-patrimonio",
    ]);
    // Cada tema del día trae sus dos variantes (a/b) y ninguna la escribe el
    // modelo desde la pieza: son tesis del banco.
    expect(candidates.slice(1, 13).every((candidate) => candidate.piece === undefined)).toBe(true);
  });

  it("entre semana no aparece ningún tema de fin de semana ni la pieza semanal", () => {
    const runTopics = selectTopicsForRun(bank, { weekend: false });
    const candidates = draftCandidatesFor(runTopics, { now: MONDAY, usedSeries: noSeriesUsed });
    const ids = candidates.map((candidate) => candidate.topic.id);

    expect(ids).not.toContain("pregunta-abierta");
    expect(ids).not.toContain("excedente-parado");
    expect(ids).not.toContain("caja-no-es-patrimonio");
    expect(ids[0]).toBe("derecho-calendario");
  });

  it("la pieza semanal ya publicada no se repite esa semana", () => {
    const runTopics = selectTopicsForRun(bank, { weekend: true });
    const used = new Set(["x-pregunta-abierta-2026-12-12"]);
    const candidates = draftCandidatesFor(runTopics, { now: SATURDAY, usedSeries: used });

    expect(candidates[0]?.topic.id).not.toBe("pregunta-abierta");
    expect(candidates[0]?.topic.weekendOnly).toBe(true);
  });
});
