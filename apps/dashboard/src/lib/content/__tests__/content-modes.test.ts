import { describe, expect, it } from "vitest";
import {
  CONTENT_MODES,
  selectTopicsByMode,
  SNARAI_OPEN_QUESTION,
  SNARAI_TOPIC_BANK,
  topicsFor,
  type ContentMode,
} from "../topic-bank";

/**
 * El modo es la variable del experimento (`docs/MODOS-DE-CONTENIDO.md`).
 *
 * Estos tests fallan si alguien deja un tema sin modo, si cambia el reparto sin
 * actualizar el documento, si el selector mezcla modos, o si aparece una tesis
 * que no estaba en el banco.
 */

/** Reparto declarado en `docs/MODOS-DE-CONTENIDO.md` §3.1. */
const DISTRIBUTION: Record<ContentMode, number> = {
  documento: 11,
  contraste: 9,
  lugar: 2,
  pregunta: 3,
};

/** Las 25 tesis existentes, en orden. El experimento no agrega temas. */
const EXISTING_IDS = [
  "derecho-calendario",
  "quien-administra",
  "que-hay-en-el-documento",
  "un-ano-con-tu-titulo",
  "por-que-bucerias",
  "dos-de-52",
  "cuatro-niveles",
  "temporada-el-lugar",
  "mito-no-lo-usas",
  "como-se-lee",
  "el-ano-completo",
  "documento-antes-que-conversacion",
  "quien-firma",
  "salida-prevista",
  "preguntas-frecuentes-bucerias",
  "no-es-un-hotel",
  "expediente-completo",
  "ritmo-de-un-titular",
  "excedente-parado",
  "dinero-que-no-trabaja",
  "local-comercial-vs-derecho",
  "negocio-activo-concentrado",
  "decision-postergada",
  "caja-no-es-patrimonio",
  "pregunta-abierta",
];

describe("modos de contenido · el banco declara la variable", () => {
  it("todo tema trae un modo de los cuatro", () => {
    for (const topic of SNARAI_TOPIC_BANK) {
      expect(CONTENT_MODES).toContain(topic.mode);
    }
  });

  it("el banco no inventa temas: siguen siendo las mismas 25 tesis", () => {
    expect(SNARAI_TOPIC_BANK.map((topic) => topic.id)).toEqual(EXISTING_IDS);
  });

  it("el reparto por modo es el que documenta el plan", () => {
    for (const mode of CONTENT_MODES) {
      expect(selectTopicsByMode(mode).length).toBe(DISTRIBUTION[mode]);
    }
    const total = CONTENT_MODES.reduce((sum, mode) => sum + DISTRIBUTION[mode], 0);
    expect(total).toBe(SNARAI_TOPIC_BANK.length);
  });

  it("ningún modo se queda sin tesis", () => {
    for (const mode of CONTENT_MODES) {
      expect(selectTopicsByMode(mode).length).toBeGreaterThan(0);
    }
  });

  it("la pieza del sábado es del modo pregunta", () => {
    expect(SNARAI_OPEN_QUESTION.mode).toBe("pregunta");
  });
});

describe("modos de contenido · selector por modo", () => {
  it("devuelve sólo el modo pedido y en el orden del banco", () => {
    const lugar = selectTopicsByMode("lugar");
    expect(lugar.map((topic) => topic.id)).toEqual([
      "por-que-bucerias",
      "temporada-el-lugar",
    ]);
    expect(lugar.every((topic) => topic.mode === "lugar")).toBe(true);
  });

  it("no modifica el banco original", () => {
    const before = SNARAI_TOPIC_BANK.map((topic) => topic.id);
    selectTopicsByMode("documento");
    expect(SNARAI_TOPIC_BANK.map((topic) => topic.id)).toEqual(before);
  });

  it("acepta el banco de otro tenant sin inventar temas", () => {
    const bank = topicsFor("otro-tenant");
    expect(bank).toEqual([]);
    expect(selectTopicsByMode("documento", bank)).toEqual([]);
  });

  it("un banco filtrado por día sigue funcionando con el selector de modo", () => {
    const weekendOnlyBank = topicsFor("snarai").filter((topic) => topic.weekendOnly === true);
    const contraste = selectTopicsByMode("contraste", weekendOnlyBank);
    expect(contraste).toHaveLength(5);
    expect(contraste.every((topic) => topic.weekendOnly === true)).toBe(true);
  });
});
