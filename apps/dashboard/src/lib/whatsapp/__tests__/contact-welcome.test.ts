import { describe, it, expect } from "vitest";
import { buildPodWelcome, buildContactContextBlock, shouldWelcome, type PodContact } from "../contact-welcome";

function contact(overrides: Partial<PodContact> = {}): PodContact {
  return {
    id: "c1",
    name: "Annie",
    role: "ENCARGADA",
    relationship: null,
    phone: "525529093538",
    email: null,
    context: {},
    welcomeEnabled: true,
    welcomeCooldownHours: 168,
    lastWelcomedAt: null,
    ...overrides,
  };
}

describe("WhatsApp · bienvenida y contexto de contactos de Deal Pod", () => {
  it("CW-01: usa la bienvenida propia del contacto y sustituye el nombre", () => {
    const msg = buildPodWelcome(
      contact({
        context: { customWelcome: "Hola {{firstName}}, bienvenida al equipo de Celeste. Soy Hermes." },
      }),
    );
    expect(msg).toContain("Hola Annie, bienvenida al equipo de Celeste");
    expect(msg).not.toContain("Fase 0");
  });

  it("CW-02: sin bienvenida propia conserva la bienvenida genérica", () => {
    const msg = buildPodWelcome(contact({ context: { projectSummary: "Proyecto Celeste." } }));
    expect(msg).toContain("Hola Annie, soy Hermes, de Pandora's");
    expect(msg).toContain("Proyecto Celeste.");
  });

  it("CW-03: inyecta FAQs, objeciones, puntos clave y restricciones en el contexto", () => {
    const block = buildContactContextBlock(
      contact({
        context: {
          company: "Celeste Beach Residences & Spa",
          roleBrief: "Nueva encargada comercial del lado de Celeste",
          talkingPoints: ["Hay 104 fracciones disponibles."],
          faqs: [{ q: "¿Garantizan ventas?", a: "No. Garantizamos proceso, operación y medición." }],
          objections: [{ objection: "Es caro", response: "Son USD 7,900 por 90 días, con entregables y reporte semanal." }],
          doNotSay: ["No prometer rendimientos ni ventas garantizadas."],
          nextStep: "Confirmar los datos pendientes y agendar kickoff.",
          escalation: "Decisiones de precio o contrato se escalan a Marco.",
          dealUrl: "https://dash.pandoras.finance/deal/PDR-63C2E9",
        },
      }),
    );
    expect(block).toContain("P: ¿Garantizan ventas?");
    expect(block).toContain("Objeción: Es caro");
    expect(block).toContain("NO decir ni prometer");
    expect(block).toContain("Siguiente paso sugerido");
    expect(block).toContain("Escalamiento");
    expect(block).toContain("PDR-63C2E9");
  });

  it("CW-04: respeta el cooldown de bienvenida", () => {
    const now = Date.parse("2026-12-18T12:00:00Z");
    expect(shouldWelcome(contact(), now)).toBe(true);
    expect(shouldWelcome(contact({ lastWelcomedAt: new Date("2026-12-18T00:00:00Z") }), now)).toBe(false);
    expect(shouldWelcome(contact({ welcomeEnabled: false }), now)).toBe(false);
  });
});
