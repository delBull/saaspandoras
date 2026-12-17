import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../../../../..");

function read(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

/**
 * La propuesta económica vigente de Celeste es la del pitch:
 * configuración inicial USD 2,500 + operación USD 1,800/mes × 3 = USD 7,900.
 * Esta prueba evita que la propuesta visual, el PDR o el deck vuelvan a divergir.
 */
describe("Celeste · propuesta económica y enfoque de conversión", () => {
  const sources = {
    propuesta: read("apps/dashboard/src/app/propuesta/celeste/page.tsx"),
    documento: read("docs/CELESTE-PROPUESTA-FRACTIONAL-2026-12.md"),
    deck: read("apps/dashboard/src/lib/nexus/decks/celeste.deck.json"),
    pitchFallback: read("apps/dashboard/src/app/pitch/celeste/page.tsx"),
    catalogo: read("apps/dashboard/src/lib/nexus/presentations-catalog.ts"),
  };
  // (El enlace personal de alta B2B se prueba con CRON_SECRET en los tests de correos.)

  it("todos los documentos activos usan USD 7,900 (2,500 + 1,800 × 3)", () => {
    for (const [name, content] of Object.entries(sources)) {
      expect(content, `${name} debe incluir 7,900`).toContain("7,900");
      expect(content, `${name} no debe incluir 12,000`).not.toContain("12,000");
    }
  });

  it("la propuesta describe adquisición orientada a conversión sin exponer nombres internos", () => {
    for (const [name, content] of Object.entries({ propuesta: sources.propuesta, documento: sources.documento })) {
      expect(content, `${name} debe incluir conversaciones calificadas`).toContain("conversaciones calificadas");
      expect(content, `${name} no debe nombrar SMAV`).not.toContain("SMAV");
      expect(content, `${name} no debe nombrar S'Narai`).not.toContain("S'Narai");
      expect(content, `${name} no debe nombrar S&apos;Narai`).not.toContain("S&apos;Narai");
    }
    expect(sources.documento).toContain("costo por lead calificado");
  });

  it("la propuesta documenta el flujo de aceptación, alta como cliente y onboarding", () => {
    expect(sources.documento).toContain("Aceptación, alta como cliente y onboarding");
    expect(sources.documento).toContain("insignia de adquisición");
    expect(sources.documento).toContain("Developer Hub de tenant");
    expect(sources.documento).toContain("Nexus es operación interna");
    expect(sources.propuesta).toContain("Aceptación, alta como cliente y onboarding");
  });

  it("el pitch y la propuesta enlazan a la aceptación visual vigente de Celeste", () => {
    expect(sources.catalogo).toContain("/propuesta/celeste?deal=PDR-63C2E9");
    expect(sources.pitchFallback).toContain("/propuesta/celeste?deal=PDR-63C2E9");
    expect(sources.propuesta).toContain('CELESTE_DEAL_PUBLIC_ID = "PDR-63C2E9"');
    expect(sources.propuesta).toContain("AcceptProposalButton");
    expect(sources.propuesta).toContain("Aceptar propuesta");
  });

  it("la propuesta que recibe el cliente no se presenta como borrador interna", () => {
    expect(sources.propuesta).not.toContain("no enviada");
    expect(sources.propuesta).not.toContain("actualmente en borrador y no enviado");
  });

  it("el pago de la configuración inicial es USD 2,500, no un 50% de USD 1,250", () => {
    for (const [name, content] of Object.entries({ propuesta: sources.propuesta, documento: sources.documento })) {
      expect(content, `${name} debe incluir USD 2,500`).toContain("2,500");
      expect(content, `${name} no debe incluir 1,250`).not.toContain("1,250");
      expect(content, `${name} no debe presentar el pago como 50%`).not.toContain("50% de la configuración");
    }
  });
});
