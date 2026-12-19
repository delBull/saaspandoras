import { describe, expect, it, vi, beforeEach } from "vitest";

let clientRow: any = null;
let leadRow: any = null;
let leadInsert: any = null;
let auditInsert: any = null;
let discordAlerts: any[] = [];
let scheduleCalls: any[] = [];
let processCalls: any[] = [];

vi.mock("@saasfly/db-core", () => {
  const db = {
    select: () => ({
      from: (table: any) => ({
        where: () => ({
          limit: async () => {
            if (table?.__t === "clients") return clientRow ? [clientRow] : [];
            if (table?.__t === "projects") return [{ id: 148 }];
            if (table?.__t === "marketing_leads") return leadRow ? [leadRow] : [];
            return [];
          },
        }),
      }),
    }),
    update: (table: any) => ({
      set: (patch: any) => ({
        where: async () => {
          if (table?.__t === "clients" && clientRow) {
            clientRow = { ...clientRow, ...patch };
          }
        },
      }),
    }),
    insert: (table: any) => ({
      values: (values: any) => {
        if (table?.__t === "marketing_leads") {
          leadInsert = values;
          return {
            onConflictDoUpdate: () => ({
              returning: async () => {
                leadRow = { id: "lead-growth-1", ...values };
                return [{ id: "lead-growth-1" }];
              },
            }),
          };
        }
        if (table?.__t === "audit") {
          auditInsert = values;
          return Promise.resolve();
        }
        if (table?.__t === "clients") {
          clientRow = { id: "client-new", ...values };
          return Promise.resolve();
        }
        return Promise.resolve();
      },
    }),
  };
  return {
    db,
    and: (...args: any[]) => args,
    eq: (...args: any[]) => args,
    clients: { __t: "clients" },
    marketingLeads: { __t: "marketing_leads", projectId: "project_id", email: "email" },
    nexusDealAuditEvents: { __t: "audit" },
    projects: { __t: "projects" },
  };
});

vi.mock("@saasfly/nexus-deals-sdk", () => ({
  sendDealRoomAlert: vi.fn(async (input: any) => {
    discordAlerts.push(input);
    return true;
  }),
}));

vi.mock("../client-onboarding-emails", () => ({
  scheduleClientOnboardingEmails: vi.fn(async (input: any) => {
    scheduleCalls.push(input);
    return { welcomeId: "mail-w", questionnaireId: "mail-q", questionnaireDueAt: "2026-12-18T12:00:00.000Z" };
  }),
  processClientOnboardingEmails: vi.fn(async (input: any) => {
    processCalls.push(input);
    return { checked: 1, sent: 1, failed: 0 };
  }),
}));

import { handleClientAcceptance } from "../client-acceptance";

const ROOM = {
  id: "room-uuid-1",
  publicId: "PDR-63C2E9",
  kind: "PROPOSAL",
  status: "SIGNED",
  title: "Celeste · Propuesta comercial fractional",
  counterparty: "Eduardo (Dir. Comercial / Propietario)",
  company: "Celeste Beach Residences & Spa",
  summary: "Configuración inicial USD 2,500 + operación USD 1,800/mes × 3 = USD 7,900.",
  createdBy: "marco.munoz9@gmail.com",
};

const INPUT = {
  room: ROOM,
  signerEmail: "eduardo.garza.castillon@gmail.com",
  name: "Eduardo Garza",
  phone: "+52 1 322 000 0000",
  company: "Celeste Beach Residences & Spa",
  role: "Propietario",
  wallet: "0xabc123",
  signature: "0xdeadbeefcafebabe",
  signedAt: new Date("2026-12-17T18:00:00.000Z"),
};

describe("handleClientAcceptance", () => {
  beforeEach(() => {
    clientRow = {
      id: "client-existing",
      email: INPUT.signerEmail,
      name: "Celeste Beach Residences & Spa",
      status: "negotiating",
      metadata: { presentationId: "celeste" },
      phone: null,
      walletAddress: null,
      notes: "old note",
      source: "manual",
      package: null,
    };
    leadRow = null;
    leadInsert = null;
    auditInsert = null;
    discordAlerts = [];
    scheduleCalls = [];
    processCalls = [];
  });

  it("AC-01: guarda cliente, lo suma a Growth de pandoras, programa onboarding y avisa a Discord", async () => {
    const result = await handleClientAcceptance(INPUT);

    expect(result).toMatchObject({
      applied: true,
      alreadyProcessed: false,
      clientId: "client-existing",
      growthLeadId: "lead-growth-1",
      badgeIssued: true,
    });
    expect(result.onboarding?.questionnaireId).toBe("mail-q");

    // Cliente oficial
    expect(clientRow.status).toBe("closed_won");
    expect(clientRow.package).toBe("growth-managed-90d");
    expect(clientRow.metadata.clientAcceptance).toMatchObject({
      status: "ACCEPTED",
      dealPublicId: "PDR-63C2E9",
      source: "deal_room_signature",
      badge: { id: "cliente-pandoras" },
    });

    // Growth OS del proyecto pandoras
    expect(leadInsert).toMatchObject({
      projectId: 148,
      ownerContext: "pandora",
      scope: "b2b",
      email: INPUT.signerEmail,
      crmStage: "CLOSED_WON",
      intent: "invest",
      quality: "high",
      source: "deal_room_acceptance",
      product: "GROWTH_OS",
    });
    expect(leadInsert.metadata.tags).toContain("CLIENTE");
    expect(leadInsert.metadata.tags).toContain("PROPUESTA_ACEPTADA");

    // Onboarding y notificación al operador
    expect(scheduleCalls).toHaveLength(1);
    expect(processCalls).toEqual([
      { now: INPUT.signedAt, limit: 2, dealPublicId: "PDR-63C2E9", recipientEmail: INPUT.signerEmail, kind: "welcome" },
    ]);
    expect(discordAlerts).toHaveLength(1);
    expect(discordAlerts[0].action).toContain("Propuesta aceptada");
    expect(discordAlerts[0].detail).toContain("lead-growth-1");
    expect(auditInsert.action).toContain("Client accepted");
  });

  it("AC-02: es idempotente si la aceptación de esa sala ya se procesó", async () => {
    clientRow.metadata.clientAcceptance = { dealPublicId: "PDR-63C2E9", growthLeadId: "lead-1", badge: { id: "cliente-pandoras" } };

    const result = await handleClientAcceptance(INPUT);

    expect(result).toMatchObject({
      applied: false,
      alreadyProcessed: true,
      clientId: "client-existing",
      growthLeadId: "lead-1",
      badgeIssued: true,
    });
    expect(leadInsert).toBeNull();
    expect(scheduleCalls).toHaveLength(0);
    expect(discordAlerts).toHaveLength(0);
  });

  it("AC-03: no procesa acuerdos que no son propuestas ni propuestas no firmadas por todos", async () => {
    const agreement = await handleClientAcceptance({ ...INPUT, room: { ...ROOM, kind: "AGREEMENT" } });
    expect(agreement.applied).toBe(false);
    expect(clientRow.status).toBe("negotiating");

    const notSigned = await handleClientAcceptance({ ...INPUT, room: { ...ROOM, status: "PROPOSAL_SENT" } });
    expect(notSigned.applied).toBe(false);
    expect(leadInsert).toBeNull();
    expect(scheduleCalls).toHaveLength(0);
  });

  it("AC-04: la aceptación visual dispara cliente, Growth, bienvenida y seguimiento antes de firmar", async () => {
    const visual = await handleClientAcceptance({
      ...INPUT,
      room: { ...ROOM, status: "DRAFT" },
      signature: null,
      via: "visual_proposal",
    });

    expect(visual).toMatchObject({
      applied: true,
      alreadyProcessed: false,
      clientId: "client-existing",
      welcomeEmailSent: true,
      badgeIssued: true,
    });
    expect(clientRow.metadata.clientAcceptance).toMatchObject({
      status: "ACCEPTED",
      dealPublicId: "PDR-63C2E9",
      source: "visual_proposal_acceptance",
      signed: false,
    });
    expect(clientRow.metadata.clientAcceptance.visualAcceptedAt).toBeTruthy();
    expect(leadInsert).toMatchObject({
      source: "visual_proposal_acceptance",
      crmStage: "CLOSED_WON",
      nextStep: "Firma en Deal Room y pago de configuración inicial",
    });
    expect(scheduleCalls).toHaveLength(1);
    expect(scheduleCalls[0].metadata.via).toBe("visual_proposal");
    expect(processCalls).toHaveLength(1);
    expect(auditInsert.action).toContain("visual proposal");
    expect(discordAlerts[0].action).toContain("propuesta visual");
  });

  it("AC-05: la firma posterior completa la evidencia sin duplicar correos ni Growth", async () => {
    await handleClientAcceptance({
      ...INPUT,
      room: { ...ROOM, status: "DRAFT" },
      signature: null,
      via: "visual_proposal",
    });
    const schedulesBefore = scheduleCalls.length;
    const alertsBefore = discordAlerts.length;

    const signed = await handleClientAcceptance(INPUT);

    expect(signed).toMatchObject({ applied: false, alreadyProcessed: true });
    expect(clientRow.metadata.clientAcceptance).toMatchObject({
      signed: true,
      source: "visual_proposal_acceptance",
    });
    expect(clientRow.metadata.clientAcceptance.signedAt).toBeTruthy();
    expect(scheduleCalls).toHaveLength(schedulesBefore);
    expect(discordAlerts).toHaveLength(alertsBefore);
  });
});
