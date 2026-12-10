import { describe, expect, it } from "vitest";
import { FORBIDDEN_TERMS, SNARAI_OPEN_QUESTION } from "../topic-bank";
import {
  findSalesCta,
  openQuestionPiece,
  OPEN_QUESTION_MAX_LEN,
  OPEN_QUESTION_MIN_LEN,
} from "../open-question";
import { applyHumanizer } from "../humanizer-gate";

/**
 * La pregunta del sábado no la escribe el modelo: se rota del banco.
 *
 * Estos tests fallan si alguien:
 *  - mete un CTA de venta en una variante;
 *  - cambia la franja del sábado 21:00;
 *  - deja la rotación fija (la misma pregunta dos semanas seguidas);
 *  - rompe la puerta del humanizador con una variante por debajo del piso.
 */

// Sábado 12 dic 2026 · 14:45 CDMX
const SATURDAY = new Date("2026-12-12T20:45:00.000Z");

describe("pregunta abierta · rotación semanal", () => {
  it("sale el sábado 21:00 de la zona de negocio", () => {
    const piece = openQuestionPiece(SNARAI_OPEN_QUESTION, SATURDAY);
    expect(piece).not.toBeNull();
    // Sábado 21:00 CDMX = domingo 03:00 UTC.
    expect(piece!.scheduledAt.toISOString()).toBe("2026-12-13T03:00:00.000Z");
  });

  it("la serie lleva la fecha del sábado: no choca con el unique de x_posts", () => {
    const piece = openQuestionPiece(SNARAI_OPEN_QUESTION, SATURDAY);
    expect(piece!.series).toBe("x-pregunta-abierta-2026-12-12");
  });

  it("dos semanas seguidas no repiten la misma variante", () => {
    const first = openQuestionPiece(SNARAI_OPEN_QUESTION, SATURDAY);
    const next = openQuestionPiece(SNARAI_OPEN_QUESTION, new Date("2026-12-19T20:45:00.000Z"));
    expect(first!.variant).not.toBe(next!.variant);
    expect(first!.text).not.toBe(next!.text);
  });

  it("rota las seis variantes del banco", () => {
    const pieces = Array.from({ length: 6 }, (_, index) =>
      openQuestionPiece(SNARAI_OPEN_QUESTION, new Date(SATURDAY.getTime() + index * 7 * 86_400_000)),
    );
    expect(pieces.every((piece) => piece !== null)).toBe(true);
    expect(new Set(pieces.map((piece) => piece!.variant)).size).toBe(6);
    expect(new Set(pieces.map((piece) => piece!.text)).size).toBe(6);
    expect(pieces.map((piece) => piece!.rotations)).toEqual([6, 6, 6, 6, 6, 6]);
  });

  it("sin variantes no inventa la pregunta", () => {
    expect(openQuestionPiece({ ...SNARAI_OPEN_QUESTION, variants: [] }, SATURDAY)).toBeNull();
    expect(openQuestionPiece(undefined, SATURDAY)).toBeNull();
    expect(openQuestionPiece({ ...SNARAI_OPEN_QUESTION, format: "ficha" }, SATURDAY)).toBeNull();
  });
});

describe("pregunta abierta · contenido", () => {
  it("ninguna variante lleva CTA de venta", () => {
    for (const variant of SNARAI_OPEN_QUESTION.variants ?? []) {
      expect(findSalesCta(variant)).toEqual([]);
    }
  });

  it("el detector de CTA sí detecta uno (la prueba no pasa por vacío)", () => {
    expect(findSalesCta("Comenta SNARAI y te mando el documento")).toContain("comenta");
    expect(findSalesCta("Escríbenos por WhatsApp")).toContain("whatsapp");
  });

  it("todas caben en la franja de longitud y pasan la puerta", () => {
    for (const variant of SNARAI_OPEN_QUESTION.variants ?? []) {
      expect(variant.length).toBeGreaterThanOrEqual(OPEN_QUESTION_MIN_LEN);
      expect(variant.length).toBeLessThanOrEqual(OPEN_QUESTION_MAX_LEN);

      const gate = applyHumanizer(variant, {
        org: "snarai",
        surface: "x",
        minScore: 60,
        banned: FORBIDDEN_TERMS,
      });
      // El piso de la cola de X es 55: una pregunta no puede caer por debajo.
      expect(gate.score, `score de "${variant.slice(0, 40)}…"`).toBeGreaterThanOrEqual(55);
    }
  });

  it("todas preguntan algo", () => {
    for (const variant of SNARAI_OPEN_QUESTION.variants ?? []) {
      expect(variant).toContain("?");
    }
  });
});
