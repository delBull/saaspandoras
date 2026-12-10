import { describe, expect, it } from "vitest";
import {
  applyHumanizer,
  DEFAULT_HUMANIZER_MIN_SCORE,
  findBannedTerms,
  HumanizerBlockedError,
  humanizerStamp,
  resolveHumanizerPolicy,
} from "../humanizer-gate";
import { humanize, scoreHuman } from "../humanize";

/**
 * La puerta no es un adorno: si desaparece, los tests se caen.
 *
 *  - texto bueno → PASS y sale intacto (o casi);
 *  - texto de relleno → REVIEW, con el texto ya limpio y sin bloquear;
 *  - término prohibido → lanza y dice cuáles;
 *  - español MX → las frases de folleto se van y la VOICE distingue trato
 *    coherente de trato mezclado.
 */

const GOOD_SPANISH =
  "En marzo de 2026 firmamos 14 títulos en Bucerías. Nosotros revisamos cada calendario " +
  "con el titular antes de la entrega. El notario, que llegó tarde ese día, firmó de todos " +
  "modos. Yo prefiero decirlo así: el documento manda, y el resto lo resolvemos en la mesa " +
  "con el equipo de administración cuando aparece una duda real del titular.";

const SLOP_SPANISH =
  "En el mundo de la hotelería, sumérgete en una experiencia única y descubre cómo nuestro " +
  "enfoque innovador no solo mejora el servicio, sino que eleva la experiencia. En definitiva, " +
  "una solución integral — de clase mundial.";

const COHERENT_TUTEO =
  "Tú revisas el calendario antes de firmar. Puedes reservar tus semanas y tienes el contrato " +
  "a la vista. Tu documentación queda en el expediente y tú decides cuándo firmas, sin que " +
  "nadie te apure en la mesa. Si te surge una duda, escribes y la resolvemos contigo.";

const MIXED_ADDRESS =
  "Usted revisa el calendario antes de firmar. Puedes reservar tus semanas y tienes el contrato " +
  "a la vista. Su documentación queda en el expediente y tú decides cuándo firma, sin que " +
  "nadie le apure en la mesa. Si le surge una duda, escribes y la resolvemos con usted.";

describe("applyHumanizer · calidad", () => {
  it("un texto con voz pasa y conserva el texto", () => {
    const result = applyHumanizer(GOOD_SPANISH, { org: "snarai", surface: "x" });
    expect(result.verdict).toBe("PASS");
    expect(result.score).toBeGreaterThanOrEqual(DEFAULT_HUMANIZER_MIN_SCORE);
    expect(result.text).toBe(GOOD_SPANISH);
    expect(result.changed).toBe(false);
    expect(result.surface).toBe("x");
    expect(result.minScore).toBe(DEFAULT_HUMANIZER_MIN_SCORE);
  });

  it("un texto de relleno queda en REVIEW y devuelve el texto humanizado", () => {
    const result = applyHumanizer(SLOP_SPANISH, {
      org: "snarai",
      surface: "instagram",
    });
    expect(result.verdict).toBe("REVIEW");
    expect(result.score).toBeLessThan(DEFAULT_HUMANIZER_MIN_SCORE);
    expect(result.changed).toBe(true);
    // Sin bloquear: hay texto de salida.
    expect(result.text.length).toBeGreaterThan(0);
    // Las frases de folleto se fueron del texto devuelto.
    expect(result.text.toLowerCase()).not.toContain("en el mundo de");
    expect(result.text.toLowerCase()).not.toContain("sumérgete");
    expect(result.text.toLowerCase()).not.toContain("descubre cómo");
    expect(result.text).not.toContain("—");
    // La estructura «no solo… sino» se reporta, no se reescribe.
    expect(result.changes.structures.some((flag) => flag.name.includes("No solo"))).toBe(true);
  });

  it("el umbral lo pone el llamador: el mismo texto puede pasar o revisarse", () => {
    const strict = applyHumanizer(GOOD_SPANISH, { surface: "x", minScore: 99 });
    const loose = applyHumanizer(GOOD_SPANISH, { surface: "x", minScore: 10 });
    expect(strict.verdict).toBe("REVIEW");
    expect(loose.verdict).toBe("PASS");
    expect(strict.score).toBe(loose.score);
  });
});

describe("applyHumanizer · términos prohibidos", () => {
  it("lanza con la lista de términos encontrados y no devuelve texto", () => {
    expect(() =>
      applyHumanizer("El precio incluye noches de renta y rendimiento garantizado.", {
        org: "snarai",
        surface: "outreach_email",
      }),
    ).toThrow(HumanizerBlockedError);

    try {
      applyHumanizer("Un fideicomiso con precio fijo.", { surface: "outreach_email" });
      throw new Error("no debía pasar");
    } catch (error) {
      expect(error).toBeInstanceOf(HumanizerBlockedError);
      const blocked = error as HumanizerBlockedError;
      expect(blocked.terms).toEqual(expect.arrayContaining(["fideicomiso", "precio"]));
      expect(blocked.code).toBe("HUMANIZER_FORBIDDEN_TERMS");
      expect(blocked.surface).toBe("outreach_email");
    }
  });

  it("respeta una lista propia sin arrastrar la del outreach", () => {
    // «invierte» está en la lista dura del outreach; la lista propia no lo incluye.
    const result = applyHumanizer("El socio invierte su tiempo.", {
      surface: "message",
      banned: ["fideicomiso"],
    });
    expect(result.text).toContain("invierte");
    expect(findBannedTerms("El socio invierte su tiempo.", ["invierte"])).toEqual(["invierte"]);
  });

  it("normaliza acentos y mayúsculas para encontrar el término", () => {
    expect(findBannedTerms("PLUSVALÍA y Renta", ["plusvalia", "renta"])).toEqual([
      "plusvalia",
      "renta",
    ]);
  });
});

describe("scoreHuman · español MX", () => {
  it("el trato coherente (tú) puntúa más que el trato mezclado", () => {
    const coherent = scoreHuman(COHERENT_TUTEO).checks.VOICE;
    const mixed = scoreHuman(MIXED_ADDRESS).checks.VOICE;
    expect(coherent.detail).toContain("ES:");
    expect(mixed.detail).toContain("trato mezclado");
    expect(coherent.score).toBeGreaterThan(mixed.score);
  });

  it("detecta y limpia las frases de folleto en español", () => {
    expect(humanize("Sumérgete en el mundo de las ideas y descubre cómo funciona.")).toBe(
      "Entra en las ideas y mira cómo funciona.",
    );
    const score = scoreHuman(SLOP_SPANISH);
    expect(score.checks["SLOP DENSITY"].score).toBeLessThan(50);
  });

  it("no juzga español donde no lo hay", () => {
    const english =
      "We signed fourteen titles in Bucerías this March. I reviewed every calendar with the " +
      "holder before delivery. The notary arrived late that day and signed anyway. The document " +
      "rules, and everything else we settle at the table with the administration team.";
    expect(scoreHuman(english).checks.VOICE.detail).not.toContain("ES:");
  });
});

describe("humanizerStamp", () => {
  it("expone sólo lo que se guarda en payload", () => {
    const result = applyHumanizer(GOOD_SPANISH, { org: "snarai", surface: "x" });
    const stamp = humanizerStamp(result);
    expect(Object.keys(stamp).sort()).toEqual(
      ["minScore", "score", "surface", "verdict", "weakest"].sort(),
    );
    expect(stamp.weakest.check.length).toBeGreaterThan(0);
  });
});

describe("resolveHumanizerPolicy · herencia", () => {
  it("sin organización usa el umbral de la casa y no lee otro tenant", async () => {
    await expect(resolveHumanizerPolicy(null)).resolves.toEqual({
      minScore: DEFAULT_HUMANIZER_MIN_SCORE,
      source: "default",
    });
    await expect(resolveHumanizerPolicy("  ")).resolves.toEqual({
      minScore: DEFAULT_HUMANIZER_MIN_SCORE,
      source: "default",
    });
  });
});
