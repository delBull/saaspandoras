import { describe, expect, it, vi, beforeEach } from "vitest";

let clientRow: any = null;
let lastUpdate: any = null;
let provisionResult: any = null;

vi.mock("@saasfly/db-core", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (clientRow ? [clientRow] : []),
        }),
      }),
    }),
    update: () => ({
      set: (patch: any) => ({
        where: async () => {
          lastUpdate = patch;
          if (clientRow) clientRow = { ...clientRow, ...patch };
        },
      }),
    }),
  },
  clients: { __t: "clients" },
  eq: (...args: any[]) => args,
}));

vi.mock("@/lib/nexus/client-onboarding-token", () => ({
  verifyClientOnboardingToken: vi.fn(() => ({
    clientId: "client-1",
    dealPublicId: "PDR-63C2E9",
    email: "eduardo@example.com",
  })),
}));

vi.mock("@/lib/nexus/client-provisioning", () => ({
  provisionAcceptedClient: vi.fn(async () => provisionResult),
}));

import { POST } from "../route";

const ANSWERS = {
  legalName: "Arenas Encantadas S.A. de C.V.",
  taxId: "RFC123456ABC",
  legalRepresentative: "Eduardo Garza",
  fiscalAddress: "Huatulco, Oaxaca",
  privacyContact: "privacidad@celeste.com",
  privacyAccepted: true,
  inventoryCount: "104 fracciones (50% restante)",
  pricingNotes: "2 rec: USD 138,000; 3 rec: USD 181,000",
};

function request(answers: any = ANSWERS, token = "token-valido") {
  return new Request("http://localhost/api/public/client-onboarding", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, answers }),
  });
}

describe("POST /api/public/client-onboarding", () => {
  beforeEach(() => {
    clientRow = {
      id: "client-1",
      email: "eduardo@example.com",
      name: "Celeste Beach Residences & Spa",
      metadata: {
        clientAcceptance: {
          status: "ACCEPTED",
          dealPublicId: "PDR-63C2E9",
          dealRoomId: "room-1",
        },
      },
    };
    lastUpdate = null;
    provisionResult = {
      ok: true,
      clientId: "client-1",
      slug: "celeste",
      projectId: 200,
      portalUrl: "/portal/celeste/overview",
      magicLinkSent: true,
      alreadyProvisioned: false,
      hermesProvisioned: true,
    };
  });

  it("ONB-01: guarda cuestionario con DPA y aprovisiona el tenant sin wallet", async () => {
    const res = await POST(request());
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      questionnaireSaved: true,
      provisioned: true,
      slug: "celeste",
      portalUrl: "/portal/celeste/overview",
      magicLinkSent: true,
      hermesProvisioned: true,
    });
    expect(lastUpdate.metadata.onboardingQuestionnaire).toMatchObject({
      legalName: ANSWERS.legalName,
      taxId: ANSWERS.taxId,
      privacyAccepted: true,
      source: "client_onboarding_token",
    });
    expect(lastUpdate.metadata.onboardingQuestionnaire.privacyNoticeAcceptedAt).toBeTruthy();
  });

  it("ONB-02: exige aceptación del aviso de privacidad y datos legales", async () => {
    const res = await POST(request({ ...ANSWERS, privacyAccepted: false }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Faltan datos");
    expect(lastUpdate).toBeNull();
  });

  it("ONB-03: rechaza si el cliente no tiene la propuesta aceptada para esa sala", async () => {
    clientRow.metadata.clientAcceptance.dealPublicId = "PDR-OTRO";
    const res = await POST(request());
    expect(res.status).toBe(403);
    expect(lastUpdate).toBeNull();
  });

  it("ONB-04: si el aprovisionamiento falla, conserva el cuestionario y no finge éxito", async () => {
    provisionResult = { ok: false, code: "PROVISION_FAILED", error: "fallo simulado" };
    const res = await POST(request());
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, questionnaireSaved: true, provisioned: false });
    expect(lastUpdate.metadata.onboardingQuestionnaire).toBeTruthy();
  });
});
