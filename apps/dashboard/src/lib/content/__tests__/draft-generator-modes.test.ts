import { describe, expect, it } from "vitest";
import {
  bankShortFor,
  draftCandidatesFor,
  filterTopicsByModes,
  normalizeContentModes,
} from "../draft-generator";
import { selectTopicsForRun, topicsFor, type ContentMode } from "../topic-bank";

/**
 * El generador ya obedece a `tenantRuntimeConfig.content.modes`.
 *
 * Si alguien desconecta el filtro, la corrida vuelve a publicar los cuatro modos
 * mezclados en la misma semana y la muestra deja de ser comparable: estos tests
 * fallan.
 */

const SATURDAY = new Date("2026-12-12T14:00:00.000Z"); // sábado 08:00 CDMX
const MONDAY = new Date("2026-12-14T14:00:00.000Z"); // lunes 08:00 CDMX
const bank = topicsFor("snarai");

describe("modos del tenant · lectura de la configuración", () => {
  it("sin configuración no hay modos: la corrida usa todos, como antes", () => {
    expect(normalizeContentModes(null)).toEqual([]);
    expect(normalizeContentModes(undefined)).toEqual([]);
    expect(normalizeContentModes("documento")).toEqual([]);
    expect(normalizeContentModes(42)).toEqual([]);
  });

  it("descarta lo que no es un modo del banco y ordena como CONTENT_MODES", () => {
    expect(normalizeContentModes(["contraste", "inventado", "documento"])).toEqual([
      "documento",
      "contraste",
    ]);
    expect(normalizeContentModes(["Contraste ", 7, null, "pregunta"])).toEqual([
      "pregunta",
      "contraste",
    ]);
  });

  it("una lista vacía se trata como sin configuración", () => {
    expect(normalizeContentModes([])).toEqual([]);
  });
});

describe("modos del tenant · el lote del día se filtra, no se reordena", () => {
  it("con un modo configurado sólo entran sus tesis", () => {
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    const filtered = filterTopicsByModes(runWeekday, ["lugar"]);

    expect(filtered.map((topic) => topic.id)).toEqual(["por-que-bucerias", "temporada-el-lugar"]);
    expect(filtered.every((topic) => topic.mode === "lugar")).toBe(true);
  });

  it("sin modos devuelve el lote intacto y en el mismo orden", () => {
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    expect(filterTopicsByModes(runWeekday, []).map((topic) => topic.id)).toEqual(
      runWeekday.map((topic) => topic.id),
    );
  });

  it("el fin de semana la pieza de franja fija conserva su prioridad", () => {
    const runWeekend = selectTopicsForRun(bank, { weekend: true });
    const filtered = filterTopicsByModes(runWeekend, ["pregunta"]);

    // `pregunta` tiene tres tesis: la rotativa del sábado va primero y la de
    // fin de semana antes que la de entre semana, porque el día ya las había
    // ordenado así. El filtro no reordena: quita.
    expect(filtered.map((topic) => topic.id)).toEqual([
      "pregunta-abierta",
      "decision-postergada",
      "preguntas-frecuentes-bucerias",
    ]);
    const candidates = draftCandidatesFor(filtered, { now: SATURDAY, usedSeries: new Set() });
    expect(candidates[0]?.topic.id).toBe("pregunta-abierta");
    expect(candidates[0]?.series).toBe("x-pregunta-abierta-2026-12-12");
  });

  it("entre semana con un modo de fin de semana no queda nada que generar", () => {
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    // `contraste` sí tiene tesis entre semana; `lugar` no es de fin de semana.
    expect(filterTopicsByModes(runWeekday, ["contraste"]).length).toBeGreaterThan(0);

    const weekendOnly: ContentMode[] = ["contraste"];
    const saturdayBank = bank.filter((topic) => topic.weekendOnly === true);
    expect(filterTopicsByModes(saturdayBank, weekendOnly)).toHaveLength(5);
  });
});

describe("BANK_SHORT · el banco no alcanza el mínimo del modo", () => {
  it("un modo con menos de dos tesis se reporta en vez de completarse", () => {
    // Entre semana `pregunta` tiene una sola tesis: no alcanza el mínimo.
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    const short = bankShortFor(runWeekday, ["pregunta", "documento"]);

    expect(short).toEqual([{ mode: "pregunta", available: 1, min: 2 }]);
  });

  it("el mínimo es dos tesis por modo (docs/MODOS-DE-CONTENIDO.md §2)", () => {
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    expect(bankShortFor(runWeekday, ["lugar"])).toEqual([]);
    expect(bankShortFor(runWeekday, ["contraste"])).toEqual([]);
  });

  it("un modo sin tesis ese día se reporta con 0 disponible", () => {
    const weekendOnlyBank = bank.filter((topic) => topic.weekendOnly === true);
    // `documento` no tiene tesis de fin de semana en el banco.
    expect(bankShortFor(weekendOnlyBank, ["documento"])).toEqual([
      { mode: "documento", available: 0, min: 2 },
    ]);
  });
});

describe("modos del tenant · corrida en seco de un lunes", () => {
  it("el lote del lunes con `contraste` no incluye tesis de otro modo", () => {
    const runWeekday = selectTopicsForRun(bank, { weekend: false });
    const modes = normalizeContentModes(["contraste"]);
    const candidates = draftCandidatesFor(filterTopicsByModes(runWeekday, modes), {
      now: MONDAY,
      usedSeries: new Set(),
    });

    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((candidate) => candidate.topic.mode === "contraste")).toBe(true);
    expect(candidates.map((candidate) => candidate.topic.id)).not.toContain("derecho-calendario");
  });
});
