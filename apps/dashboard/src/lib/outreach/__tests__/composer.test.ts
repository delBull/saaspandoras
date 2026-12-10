import { describe, expect, it } from "vitest";
import {
  DEFAULT_SIGNATURE,
  buildVerifiedFact,
  composeOutreach,
  qualityBreakdown,
  type ProspectInput,
} from "../composer";
import { cellFor } from "../variants";

/**
 * El composer decide dos cosas y ninguna más: si hay propuesta y con qué
 * calidad. Estas pruebas fijan las dos reglas que no pueden aflojarse:
 *
 *  1. sin correo **no** hay propuesta;
 *  2. el puntaje sube y baja con las señales declaradas, y no inventa puntos.
 *
 * Además se comprueba que el cuerpo siempre lleva la línea de baja y que no se
 * cuela copy cuando el prospecto no trae fuente: un hecho inventado es peor que
 * un párrafo ausente.
 */

const base: ProspectInput = {
  id: "11111111-1111-1111-1111-111111111111",
  canonicalOrgId: "pandoras",
  company: "Custos Family Office, LLC",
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

describe("quality_score · señales declaradas", () => {
  it("suma las cinco señales cuando el prospecto está completo", () => {
    const { score, signals } = qualityBreakdown(base);
    expect(signals).toMatchObject({
      emailVerified: true,
      personWithRole: true,
      companyWithSource: true,
      doorAssigned: true,
    });
    // 30 + 20 + 20 + 15 + round(57 * 15 / 100 = 8.55 → 9) = 94
    expect(signals.extractionConfidence).toBe(9);
    expect(score).toBe(94);
  });

  it("sin correo verificado pierde exactamente 30 puntos", () => {
    const withEmail = qualityBreakdown(base).score;
    const withoutVerification = qualityBreakdown({ ...base, emailStatus: "unverified" }).score;
    expect(withEmail - withoutVerification).toBe(30);
    expect(qualityBreakdown({ ...base, emailStatus: "unverified" }).signals.emailVerified).toBe(false);
  });

  it("sin persona con cargo pierde 20 y lo reporta como hueco", () => {
    const result = qualityBreakdown({ ...base, personName: null, role: null });
    expect(result.signals.personWithRole).toBe(false);
    expect(result.gaps).toContain("sin persona con cargo");
    expect(qualityBreakdown(base).score - result.score).toBe(20);
  });

  it("sin puerta asignada pierde 15 y lo reporta", () => {
    const result = qualityBreakdown({ ...base, door: null });
    expect(result.signals.doorAssigned).toBe(false);
    expect(result.gaps).toContain("sin puerta asignada");
    expect(qualityBreakdown(base).score - result.score).toBe(15);
  });

  it("sin empresa citable pierde 20: una URL sola no basta", () => {
    const noCompany = qualityBreakdown({ ...base, company: null });
    expect(noCompany.signals.companyWithSource).toBe(false);
    expect(qualityBreakdown(base).score - noCompany.score).toBe(20);

    const noTitle = qualityBreakdown({ ...base, sourceTitle: null, publisher: null });
    expect(noTitle.signals.companyWithSource).toBe(false);
  });

  it("nunca sale de 0–100 aunque la confianza venga corrupta", () => {
    const broken = qualityBreakdown({ ...base, confidence: 1000 });
    expect(broken.score).toBeLessThanOrEqual(100);
    expect(broken.signals.extractionConfidence).toBe(15);

    const negative = qualityBreakdown({ ...base, confidence: -50 });
    expect(negative.score).toBeGreaterThanOrEqual(0);
    expect(negative.signals.extractionConfidence).toBe(0);
  });
});

describe("composeOutreach · sin correo no hay propuesta", () => {
  it("devuelve MISSING_EMAIL y no arma cuerpo", () => {
    const result = composeOutreach({ ...base, email: null });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("no debía generar propuesta");
    expect(result.reason).toBe("MISSING_EMAIL");
    expect(result.detail).toContain("falta correo");
  });

  it("un buzón con forma inválida tampoco genera propuesta", () => {
    const result = composeOutreach({ ...base, email: "mitchell AT custosfo.com" });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("no debía generar propuesta");
    expect(result.reason).toBe("INVALID_EMAIL");
  });

  it("un correo vacío con espacios cuenta como falta de correo", () => {
    const result = composeOutreach({ ...base, email: "   " });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("no debía generar propuesta");
    expect(result.reason).toBe("MISSING_EMAIL");
  });
});

describe("composeOutreach · cuerpo", () => {
  it("usa la celda de la puerta asignada y registra la variante", () => {
    const result = composeOutreach(base);
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.door).toBe("PATIENT_CAPITAL");
    expect(result.proposal.variant.id).toBe("fund.neutral.en.first_contact");
    expect(result.proposal.variant.doorAssigned).toBe(true);
    expect(result.proposal.variant.regionSource).toBe("default");
    expect(result.proposal.subject).toBe(cellFor("fund", "neutral", "en", "first_contact").subject);
    expect(result.proposal.language).toBe("en");
    expect(result.proposal.neutralTemplate).toBe(false);
  });

  it("sin puerta usa la audiencia genérica y no la inventa", () => {
    const result = composeOutreach({ ...base, door: null });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.door).toBeNull();
    expect(result.proposal.neutralTemplate).toBe(true);
    expect(result.proposal.variant.audience).toBe("fund");
    expect(result.proposal.variant.doorAssigned).toBe(false);
  });

  it("saluda por nombre y cita la fuente con fecha", () => {
    const result = composeOutreach(base);
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.body).toContain("Hello Mitchell,");
    expect(result.proposal.body).toContain("14 March 2026");
    expect(result.proposal.body).toContain("Chief Compliance Officer");
    expect(result.proposal.body).toContain("Custos Family Office, LLC");
  });

  it("mide el cuerpo con el humanizador sin bloquear la propuesta", () => {
    const result = composeOutreach(base);
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.humanizer.surface).toBe("outreach_email");
    expect(result.proposal.humanizer.score).toBeGreaterThan(0);
    expect(["PASS", "REVIEW"]).toContain(result.proposal.humanizer.verdict);
    expect(result.proposal.humanizer.minScore).toBe(60);
  });

  it("siempre lleva la línea de baja y la firma", () => {
    for (const door of ["CONSOLIDATOR", "PATIENT_CAPITAL", "BROKER", "MX_FAMILY", "SOVEREIGN", null]) {
      const result = composeOutreach({ ...base, door });
      if (!result.ok) throw new Error(result.detail);
      expect(result.proposal.body).toContain('"baja"');
      expect(result.proposal.body).toContain(DEFAULT_SIGNATURE);
    }
  });

  it("permite sustituir la firma (herencia a tenants)", () => {
    const result = composeOutreach(base, { signature: "Equipo de Acme Capital" });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.body).toContain("Equipo de Acme Capital");
    expect(result.proposal.body).not.toContain(DEFAULT_SIGNATURE);
  });

  it("no inventa hecho cuando la fila no trae fuente", () => {
    const result = composeOutreach({ ...base, sourceTitle: null, publisher: null });
    if (!result.ok) throw new Error(result.detail);
    expect(buildVerifiedFact({ ...base, sourceTitle: null, publisher: null }, "en")).toBeNull();
    expect(result.proposal.body).not.toContain("recorded in");
    // Sin hecho, el mensaje sigue siendo enviable y conserva el bloque principal.
    expect(result.proposal.body).toContain("The mandate is owner-direct");
  });

  it("no saluda con un nombre corrupto del extractor", () => {
    const result = composeOutreach({
      ...base,
      personName: "Team Carlos Iafigliola President",
      role: null,
    });
    if (!result.ok) throw new Error(result.detail);
    expect(result.proposal.body.startsWith("Hello,")).toBe(true);
    expect(result.proposal.body).not.toContain("Hello Team");
  });

  it("el canal whatsapp no tiene emisor: no genera propuesta", () => {
    const result = composeOutreach(base, { channel: "whatsapp" });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("no debía generar propuesta");
    expect(result.reason).toBe("CHANNEL_NOT_IMPLEMENTED");
  });
});
