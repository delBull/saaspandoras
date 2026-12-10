import { describe, expect, it } from "vitest";
import {
  COPY_MATRIX,
  FORBIDDEN_COPY_TERMS,
  MOMENTS,
  REGIONS,
  cellFor,
  createVariantTracker,
  findForbiddenTerms,
  firstFreeOpening,
  regionConflicts,
  resolveLanguage,
  resolveRegion,
  socialCopy,
} from "../variants";
import { composeOutreach, type ProspectInput } from "../composer";

/**
 * La matriz de copy adaptado se prueba por lo que **decide**, no por lo que
 * contiene de bonito:
 *
 *  1. la audiencia sale de la puerta;
 *  2. el idioma sale del país del prospecto y, sin país, de la puerta;
 *  3. la región sale del job y, sin ella, la celda es neutra (no se adivina);
 *  4. en un lote, dos propuestas del mismo tenant no repiten apertura;
 *  5. ninguna celda, en ninguna combinación, cuela un término prohibido, un emoji
 *     ni un segundo CTA.
 */

const base: ProspectInput = {
  id: "22222222-2222-2222-2222-222222222222",
  canonicalOrgId: "pandoras",
  company: "DiamondRock Hospitality Co",
  personName: "Mitchell Herr",
  role: "Chief Compliance Officer",
  email: "mitchell@custosfo.com",
  emailStatus: "verified",
  door: "PATIENT_CAPITAL",
  sourceType: "adv",
  sourceUrl: "https://files.adviserinfo.sec.gov/iapd/brochure.pdf",
  sourceTitle: "CUSTOS FAMILY OFFICE LLC · Form ADV",
  publisher: "SEC",
  publishedAt: "2026-03-14T00:00:00.000Z",
  confidence: 57,
  extraction: "regex",
};

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/u;

describe("matriz · elección por puerta", () => {
  it("cada puerta cae en su audiencia y lo registra", () => {
    const expected = {
      PATIENT_CAPITAL: "fund",
      SOVEREIGN: "fund",
      MX_FAMILY: "family_office",
      CONSOLIDATOR: "hotel_consolidator",
      BROKER: "broker",
    } as const;

    for (const [door, audience] of Object.entries(expected)) {
      const result = composeOutreach({ ...base, door });
      if (!result.ok) throw new Error(result.detail);
      expect(result.proposal.variant.audience).toBe(audience);
      expect(result.proposal.variant.doorAssigned).toBe(true);
      expect(result.proposal.variant.id.split(".")[0]).toBe(audience);
    }
  });

  it("la audiencia cambia el copy, no sólo la etiqueta", () => {
    const fund = composeOutreach({ ...base, door: "PATIENT_CAPITAL" });
    const broker = composeOutreach({ ...base, door: "BROKER" });
    if (!fund.ok || !broker.ok) throw new Error("no debía fallar");
    expect(fund.proposal.subject).not.toBe(broker.proposal.subject);
    expect(fund.proposal.body).not.toBe(broker.proposal.body);
  });
});

describe("matriz · elección por región", () => {
  it("el Pacífico nombra la costa y el vuelo corto desde TX/CA/AZ", () => {
    const result = composeOutreach(base, { region: "pacifico" });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.variant.region).toBe("pacifico");
    expect(result.proposal.variant.regionSource).toBe("job");
    expect(result.proposal.body).toContain("Pacific coast");
    expect(result.proposal.body).toContain("Texas, California and Arizona");
  });

  it("el Caribe cambia el gancho al mercado de Florida y la costa este", () => {
    const result = composeOutreach(base, { region: "caribe" });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.variant.region).toBe("caribe");
    expect(result.proposal.body).toContain("Riviera Maya");
    expect(result.proposal.body).toContain("Florida");
    expect(result.proposal.body).not.toContain("Texas, California and Arizona");
  });

  it("sin región declarada la celda es neutra y no nombra costa", () => {
    const result = composeOutreach(base);
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.variant.region).toBe("neutral");
    expect(result.proposal.variant.regionSource).toBe("default");
    expect(result.proposal.body).not.toContain("Pacific coast");
    expect(result.proposal.body).not.toContain("Riviera Maya");
    expect(result.proposal.body).toContain("The region is not named here");
  });

  it("una región no reconocida no se adivina: cae a neutro", () => {
    expect(resolveRegion({ jobRegion: "yucatan" })).toEqual({
      region: "neutral",
      source: "default",
    });
    // La fila manda sobre el job cuando existe.
    expect(resolveRegion({ rowRegion: "caribe", jobRegion: "pacifico" })).toEqual({
      region: "caribe",
      source: "row",
    });
  });
});

describe("matriz · elección por idioma", () => {
  it("US/CA leen inglés y MX/LATAM leen español", () => {
    expect(resolveLanguage({ country: "United States" })).toEqual({
      language: "en",
      source: "country",
    });
    expect(resolveLanguage({ country: "Canada" }).language).toBe("en");
    expect(resolveLanguage({ country: "Mexico" })).toEqual({
      language: "es",
      source: "country",
    });
    expect(resolveLanguage({ country: "Colombia" }).language).toBe("es");
  });

  it("un país en código ISO también decide el idioma", () => {
    expect(resolveLanguage({ country: "MX" })).toEqual({ language: "es", source: "country" });
    expect(resolveLanguage({ country: "US" }).language).toBe("en");
    expect(resolveLanguage({ country: "CA" }).language).toBe("en");
    expect(resolveLanguage({ country: "México" }).language).toBe("es");
  });

  it("sin país manda la puerta; sin puerta, inglés", () => {
    expect(resolveLanguage({ door: "MX_FAMILY" })).toEqual({ language: "es", source: "door" });
    expect(resolveLanguage({ door: "PATIENT_CAPITAL" })).toEqual({
      language: "en",
      source: "door",
    });
    expect(resolveLanguage({})).toEqual({ language: "en", source: "default" });
  });

  it("el idioma declarado en la fila manda sobre el país", () => {
    const result = composeOutreach(
      { ...base, country: "Mexico", language: "en" },
      { region: "pacifico" },
    );
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.language).toBe("en");
    expect(result.proposal.variant.languageSource).toBe("row");
  });

  it("el país de la fila decide el idioma aunque la puerta sea genérica", () => {
    const result = composeOutreach(
      { ...base, door: "PATIENT_CAPITAL", country: "Mexico", state: "NAY" },
      { region: "pacifico" },
    );
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.language).toBe("es");
    expect(result.proposal.variant.languageSource).toBe("country");
    expect(result.proposal.body).toContain("Estimado Mitchell:");
  });

  it("una oficina de familia mexicana recibe el copy en español", () => {
    const result = composeOutreach(
      { ...base, door: "MX_FAMILY", country: "Mexico" },
      { region: "pacifico" },
    );
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.language).toBe("es");
    expect(result.proposal.body).toContain("Estimado Mitchell:");
    expect(result.proposal.body).toContain("Pacífico mexicano");
  });
});

describe("matriz · anti-repetición en lote", () => {
  it("la segunda propuesta de la misma organización toma la siguiente apertura", () => {
    const tracker = createVariantTracker();
    const openings = [0, 1, 2].map(() => {
      const result = composeOutreach(base, { tracker });
      if (!result.ok) throw new Error(result.detail);
      return {
        index: result.proposal.variant.openingIndex,
        reused: result.proposal.variant.openingReused,
        firstLine: result.proposal.body.split("\n\n")[0] ?? "",
      };
    });

    expect(openings.map((entry) => entry.index)).toEqual([0, 1, 2]);
    expect(new Set(openings.map((entry) => entry.firstLine)).size).toBe(3);
    expect(openings.every((entry) => entry.reused === false)).toBe(true);
  });

  it("agotada la lista, repite la última y lo marca en vez de inventar copy", () => {
    const tracker = createVariantTracker();
    for (let index = 0; index < 3; index += 1) composeOutreach(base, { tracker });
    const fourth = composeOutreach(base, { tracker });
    if (!fourth.ok) throw new Error(fourth.detail);
    expect(fourth.proposal.variant.openingIndex).toBe(2);
    expect(fourth.proposal.variant.openingReused).toBe(true);
  });

  it("la memoria es por organización: otro tenant empieza en la primera", () => {
    const tracker = createVariantTracker();
    composeOutreach(base, { tracker });
    const other = composeOutreach({ ...base, canonicalOrgId: "otro-tenant" }, { tracker });
    if (!other.ok) throw new Error(other.detail);
    expect(other.proposal.variant.openingIndex).toBe(0);
  });

  it("firstFreeOpening elige la primera libre de la lista", () => {
    const openings = [
      { withName: "A", withoutName: "a" },
      { withName: "B", withoutName: "b" },
    ];
    expect(firstFreeOpening(openings, new Set(["A"]))).toEqual({ index: 1, reused: false });
    expect(firstFreeOpening(openings, new Set(["A", "B"]))).toEqual({ index: 1, reused: true });
  });
});

describe("matriz · copy de redes", () => {
  it("expone idioma, región, ángulo y cierre sin copiar el cuerpo del correo", () => {
    const pacifico = socialCopy({ language: "es", region: "pacifico" });
    expect(pacifico.regionWord).toBe("Pacífico mexicano");
    expect(pacifico.angle).toContain("No nombres el Caribe");
    expect(pacifico.ctaRule).toContain("una llamada a la acción");
    expect(pacifico.forbidden).toBe(FORBIDDEN_COPY_TERMS);

    const neutral = socialCopy({});
    expect(neutral.language).toBe("es");
    expect(neutral.region).toBe("neutral");
    expect(neutral.regionWord).toBe("México");
  });

  it("una pieza del Pacífico no puede nombrar el Caribe", () => {
    expect(regionConflicts("Un año en Bucerías, Riviera Nayarit.", "pacifico")).toEqual([]);
    expect(regionConflicts("Un año en Tulum, Riviera Maya.", "pacifico")).toEqual(
      expect.arrayContaining(["riviera maya", "tulum"]),
    );
    expect(regionConflicts("Cabo y el Pacífico mexicano.", "caribe")).toEqual(
      expect.arrayContaining(["cabo", "pacifico"]),
    );
    // La región neutra no acusa a nadie: no se declaró costa.
    expect(regionConflicts("Tulum y Cabo.", "neutral")).toEqual([]);
  });
});

describe("matriz · momento", () => {
  it("por defecto sólo existe primer contacto", () => {
    const result = composeOutreach(base);
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.variant.moment).toBe("first_contact");
    expect(result.proposal.variant.momentSource).toBe("default");
  });

  it("el seguimiento y la respuesta existen cuando el operador los pide", () => {
    const followUp = composeOutreach(base, { moment: "follow_up" });
    if (!followUp.ok) throw new Error(followUp.detail);
    expect(followUp.proposal.variant.moment).toBe("follow_up");
    expect(followUp.proposal.variant.momentSource).toBe("operator");
    expect(followUp.proposal.subject.startsWith("Second and last note")).toBe(true);

    const replied = composeOutreach(base, { moment: "replied" });
    if (!replied.ok) throw new Error(replied.detail);
    expect(replied.proposal.variant.moment).toBe("replied");
    expect(replied.proposal.body).toContain("confidentiality agreement");
  });

  it("un momento inválido cae a primer contacto, no a una conversación fingida", () => {
    const result = composeOutreach(base, { moment: "segundo-toque" });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.variant.moment).toBe("first_contact");
    expect(result.proposal.variant.momentSource).toBe("default");
  });
});

describe("matriz · integridad del copy", () => {
  it("tiene 72 celdas, todas con sus cinco piezas", () => {
    const cells = Object.values(COPY_MATRIX);
    expect(cells).toHaveLength(4 * 3 * 2 * 3);
    for (const cell of cells) {
      expect(cell.id).toBe(`${cell.audience}.${cell.region}.${cell.language}.${cell.moment}`);
      expect(cell.subject.length).toBeGreaterThan(10);
      expect(cell.openings.length).toBeGreaterThan(0);
      expect(cell.regionHook.length).toBeGreaterThan(40);
      expect(cell.sourceProof).toContain("{verifiedFact}");
      expect(cell.closing.length).toBeGreaterThan(40);
      expect(cell.signature).toBe("Equipo de S'Narai");
      expect(REGIONS).toContain(cell.region);
      expect(MOMENTS).toContain(cell.moment);
    }
  });

  it("ninguna celda contiene un término prohibido, ni siquiera en inglés", () => {
    for (const cell of Object.values(COPY_MATRIX)) {
      const pieces = [
        cell.subject,
        cell.regionHook,
        cell.sourceProof,
        cell.closing,
        cell.signature,
        ...cell.openings.flatMap((opening) => [opening.withName, opening.withoutName]),
      ];
      for (const piece of pieces) {
        expect(findForbiddenTerms(piece), `${cell.id} → ${piece}`).toEqual([]);
      }
    }
    // El detector no es decorativo: encuentra los términos de la lista dura.
    expect(findForbiddenTerms("Precio de entrada y rendimiento garantizado")).toEqual(
      expect.arrayContaining(["precio", "rendimiento", "garantizado"]),
    );
    expect(FORBIDDEN_COPY_TERMS).toContain("fideicomiso");
  });

  it("ningún cuerpo compuesto lleva emoji ni más de un CTA", () => {
    const combos = [
      { door: "PATIENT_CAPITAL", region: "pacifico", moment: "first_contact" },
      { door: "MX_FAMILY", region: "caribe", moment: "first_contact" },
      { door: "CONSOLIDATOR", region: "neutral", moment: "follow_up" },
      { door: "BROKER", region: "pacifico", moment: "replied" },
    ] as const;

    for (const combo of combos) {
      const result = composeOutreach(
        { ...base, door: combo.door },
        { region: combo.region, moment: combo.moment },
      );
      if (!result.ok) throw new Error(result.detail);
      expect(EMOJI.test(result.proposal.body), combo.door).toBe(false);
      expect(EMOJI.test(result.proposal.subject), combo.door).toBe(false);
      // Máximo un CTA: como mucho una pregunta en todo el mensaje.
      expect(result.proposal.body.split("?").length - 1).toBeLessThanOrEqual(1);
      expect(findForbiddenTerms(result.proposal.body)).toEqual([]);
    }
  });

  it("el cuerpo se queda en el rango del documento (90–130 palabras con hecho)", () => {
    const result = composeOutreach(base, { region: "pacifico" });
    if (!result.ok) throw new Error(result.detail);
    // Sin línea de baja ni firma, como cuenta el documento.
    const blocks = result.proposal.body.split("\n\n");
    const measured = blocks.slice(0, -2).join(" ").split(/\s+/).filter(Boolean);
    expect(measured.length).toBeGreaterThanOrEqual(90);
    expect(measured.length).toBeLessThanOrEqual(130);
  });

  it("la celda pedida existe para toda combinación declarada", () => {
    for (const audience of ["fund", "family_office", "hotel_consolidator", "broker"] as const) {
      for (const region of REGIONS) {
        for (const language of ["en", "es"] as const) {
          for (const moment of MOMENTS) {
            expect(cellFor(audience, region, language, moment).id).toBe(
              `${audience}.${region}.${language}.${moment}`,
            );
          }
        }
      }
    }
  });
});
