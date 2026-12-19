import { describe, expect, it, vi, beforeEach } from "vitest";

let executeResults: any[] = [];
let sentEmails: any[] = [];
let emailSuccess = true;

vi.mock("@saasfly/db-core", () => {
  const sql: any = (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values });
  sql.join = (chunks: unknown[]) => chunks;
  return {
    db: {
      execute: vi.fn(async () => executeResults.shift() ?? []),
    },
    sql,
  };
});

vi.mock("@saasfly/shared", () => ({
  sendEmail: vi.fn(async (payload: any) => {
    sentEmails.push(payload);
    return emailSuccess ? { success: true, id: "resend-1" } : { success: false, error: "Resend caído" };
  }),
}));

vi.mock("@saasfly/nexus-deals-sdk", () => ({
  getRoomByPublicId: vi.fn(async (publicId: string) => ({
    id: "room-uuid-1",
    publicId,
    status: "ACCEPTED",
    signers: [{ email: "eduardo.garza.castillon@gmail.com", status: "MAGIC_SENT" }],
  })),
  generateDealToken: vi.fn(() => "deal-token-test"),
}));

import {
  processClientOnboardingEmails,
  renderClientQuestionnaireEmail,
  renderClientSetupPaymentEmail,
  renderClientWelcomeEmail,
} from "../client-onboarding-emails";

const BASE = {
  dealPublicId: "PDR-63C2E9",
  clientId: "client-1",
  recipientEmail: "eduardo.garza.castillon@gmail.com",
  recipientName: "Eduardo Garza",
  company: "Celeste Beach Residences & Spa",
  dealTitle: "Celeste · Propuesta comercial fractional",
  summary: "Configuración inicial USD 2,500 + operación USD 1,800/mes × 3 = USD 7,900.",
};

describe("correos de onboarding de cliente", () => {
  beforeEach(() => {
    executeResults = [];
    sentEmails = [];
    emailSuccess = true;
    vi.stubEnv("CRON_SECRET", "test-onboarding-secret");
  });

  it("MAIL-01: bienvenida personalizada con insignia, accesos y sin promesas internas", () => {
    const { subject, html } = renderClientWelcomeEmail(BASE);
    expect(subject).toContain("Eduardo");
    expect(subject).toContain("Propuesta aceptada");
    expect(html).toContain("Hola <strong style=\"color:#ffffff;\">Eduardo</strong>");
    expect(html).toContain("/badges/cliente-pandoras.png");
    expect(html).toContain("Insignia de adquisición");
    expect(html).toContain("/client-onboarding/");
    expect(html).toContain("sin wallet");
    expect(html).toContain("/developers/docs");
    expect(html).toContain("24 horas");
    expect(html).toContain("Nexus es operación interna");
  });

  it("MAIL-02: cuestionario con datos de ambas partes y alta en línea sin wallet", () => {
    const { subject, html } = renderClientQuestionnaireEmail({ ...BASE, clientId: "client-1" });
    expect(subject).toContain("Celeste Beach Residences");
    expect(html).toContain("Datos que necesitamos de Celeste Beach Residences &amp; Spa");
    expect(html).toContain("Qué recibes de nosotros");
    expect(html).toContain("Alta en línea (sin wallet)");
    expect(html).toContain("/client-onboarding/");
    expect(html).toContain("responder este correo");
    expect(html).toContain("/developers/docs");
    expect(html).toContain("/portal/");
    expect(html).toContain("Developer Hub de Nexus es interno");
  });

  it("MAIL-05: si existe enlace de pago, el cuestionario incluye la configuración inicial de USD 2,500", () => {
    const { html } = renderClientQuestionnaireEmail({
      ...BASE,
      clientId: "client-1",
      paymentUrl: "https://dash.pandoras.finance/pay/plink-1",
    });
    expect(html).toContain("Configuración inicial · USD 2,500");
    expect(html).toContain("USD 2,500");
    expect(html).not.toContain("USD 1,250");
    expect(html).not.toContain("50%");
    expect(html).toContain("https://dash.pandoras.finance/pay/plink-1");
  });

  it("MAIL-06: la bienvenida incluye el enlace personal para firmar el PDR", () => {
    const { html } = renderClientWelcomeEmail({
      ...BASE,
      signingUrl: "https://dash.pandoras.finance/deal/PDR-63C2E9?token=deal-token-test",
    });
    expect(html).toContain("Firmar mi propuesta en el Deal Room");
    expect(html).toContain("https://dash.pandoras.finance/deal/PDR-63C2E9?token=deal-token-test");
    expect(html).toContain("USD 2,500");
  });

  it("MAIL-07: el correo de pago pide la configuración inicial de USD 2,500 (no un 50%)", () => {
    const { subject, html } = renderClientSetupPaymentEmail({
      ...BASE,
      paymentUrl: "https://dash.pandoras.finance/pay/plink-1",
      amountUsd: 2500,
    });
    expect(subject).toContain("USD 2,500");
    expect(html).toContain("USD 2,500");
    expect(html).toContain("https://dash.pandoras.finance/pay/plink-1");
    expect(html).not.toContain("USD 1,250");
    expect(html).not.toContain("50%");
  });

  it("MAIL-03: el procesador reclama y envía un correo pendiente, y marca sent", async () => {
    executeResults = [
      // select due
      [{
        id: "mail-1",
        deal_public_id: "PDR-63C2E9",
        recipient_email: BASE.recipientEmail,
        recipient_name: BASE.recipientName,
        company: BASE.company,
        kind: "welcome",
        metadata: {},
      }],
      // update claim returning
      [{ id: "mail-1" }],
      // update sent
      [],
    ];

    const result = await processClientOnboardingEmails({ now: new Date("2026-12-17T18:00:00Z") });

    expect(result).toEqual({ checked: 1, sent: 1, failed: 0 });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe(BASE.recipientEmail);
    expect(sentEmails[0].subject).toContain("Bienvenido");
    expect(sentEmails[0].html).toContain("deal/PDR-63C2E9?token=deal-token-test");
    expect(sentEmails[0].tags).toEqual([
      { name: "flow", value: "client_onboarding" },
      { name: "step", value: "welcome" },
    ]);
  });

  it("MAIL-04: si el proveedor falla, el correo queda failed y no se finge envío", async () => {
    emailSuccess = false;
    executeResults = [
      [{
        id: "mail-2",
        deal_public_id: "PDR-63C2E9",
        recipient_email: BASE.recipientEmail,
        recipient_name: BASE.recipientName,
        company: BASE.company,
        kind: "questionnaire",
        metadata: {},
      }],
      [{ id: "mail-2" }],
      [],
    ];

    const result = await processClientOnboardingEmails({ now: new Date("2026-12-18T18:00:00Z") });

    expect(result).toEqual({ checked: 1, sent: 0, failed: 1 });
    expect(sentEmails[0].subject).toContain("Onboarding de Celeste");
  });
});
