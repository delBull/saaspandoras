import { describe, expect, it, vi, beforeEach } from "vitest";

let room: any = null;
let acceptanceResult: any = null;
const updateRoom = vi.fn(async (..._args: any[]) => null);
const markMagicSent = vi.fn(async (..._args: any[]) => undefined);
const handleClientAcceptance = vi.fn(async (..._args: any[]) => acceptanceResult);

vi.mock("@saasfly/nexus-deals-sdk", () => ({
  getRoomByPublicId: vi.fn(async () => room),
  updateRoom: (...args: any[]) => updateRoom(...args),
  markMagicSent: (...args: any[]) => markMagicSent(...args),
}));

vi.mock("@/lib/nexus/client-acceptance", () => ({
  handleClientAcceptance: (...args: any[]) => handleClientAcceptance(...args),
}));

import { POST } from "../route";

function req(ip: string, body: any = { dealPublicId: "PDR-63C2E9" }) {
  return new Request("http://localhost/api/public/proposals/accept", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("POST /api/public/proposals/accept", () => {
  beforeEach(() => {
    updateRoom.mockClear();
    markMagicSent.mockClear();
    handleClientAcceptance.mockClear();
    room = {
      id: "room-uuid-1",
      publicId: "PDR-63C2E9",
      kind: "PROPOSAL",
      status: "DRAFT",
      counterparty: "Eduardo (Dir. Comercial / Propietario)",
      signers: [
        {
          email: "eduardo.garza.castillon@gmail.com",
          status: "PENDING",
          signatureName: null,
          signatureCompany: null,
          signatureRole: null,
          wallet: null,
        },
      ],
    };
    acceptanceResult = {
      applied: true,
      alreadyProcessed: false,
      clientId: "client-1",
      growthLeadId: "lead-1",
      onboarding: { welcomeId: "w1", questionnaireId: "q1", questionnaireDueAt: "2026-12-18T12:00:00.000Z" },
      badgeIssued: true,
      welcomeEmailSent: true,
    };
  });

  it("ACC-01: registra la aceptación visual, envía bienvenida y deja la sala ACCEPTED", async () => {
    const res = await POST(req("10.0.0.11"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, accepted: true, emailSent: true });
    expect(handleClientAcceptance).toHaveBeenCalledWith(
      expect.objectContaining({
        signerEmail: "eduardo.garza.castillon@gmail.com",
        via: "visual_proposal",
        signature: null,
      }),
    );
    expect(markMagicSent).toHaveBeenCalledWith("room-uuid-1", "eduardo.garza.castillon@gmail.com");
    expect(updateRoom).toHaveBeenCalledWith(expect.objectContaining({ id: "room-uuid-1", status: "ACCEPTED" }));
  });

  it("ACC-02: no finge éxito si el correo de bienvenida no salió", async () => {
    acceptanceResult = { ...acceptanceResult, welcomeEmailSent: false };
    const res = await POST(req("10.0.0.12"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, accepted: true, emailSent: false });
    expect(body.warning).toContain("no pudimos enviar el correo");
    expect(markMagicSent).not.toHaveBeenCalled();
  });

  it("ACC-03: si la propuesta ya está firmada no reenvía nada", async () => {
    room.status = "SIGNED";
    const res = await POST(req("10.0.0.13"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, accepted: true, alreadySigned: true, emailSent: false });
    expect(handleClientAcceptance).not.toHaveBeenCalled();
  });
});
