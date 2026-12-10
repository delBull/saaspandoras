import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Envío real del contacto institucional.
 *
 * La prueba vale sólo si falla cuando la guarda desaparece: verifica que en
 * sábado **no se reclama la propuesta y no se llama al proveedor**, y que la
 * fila sigue en `draft`. Rechazar no se bloquea nunca: no escribe a nadie.
 */

const draftRow = {
  id: "11111111-1111-4111-8111-111111111111",
  canonical_org_id: "snarai",
  prospect_id: "22222222-2222-4222-8222-222222222222",
  channel: "email",
  to_email: "institucion@example.test",
  subject: "Documento del proyecto",
  body: "Cuerpo de la propuesta.",
  status: "draft" as const,
  approved_by: null,
  approved_at: null,
  sent_at: null,
  provider_id: null,
  error: null,
  quality_score: 80,
  payload: {},
  created_at: "2026-12-10T15:00:00.000Z",
};

const mocks = vi.hoisted(() => ({
  getNexusAuthContext: vi.fn(() =>
    Promise.resolve({
      isAuthenticated: true,
      role: "ADMIN",
      email: "operador@example.test",
      wallet: null,
      canonicalOrgId: "snarai",
      permissions: {},
    }),
  ),
  sendEmail: vi.fn(() => Promise.resolve({ success: true as const, id: "provider-1" })),
  getProposal: vi.fn(),
  claimProposal: vi.fn(),
  rejectProposal: vi.fn(),
  markSent: vi.fn(() => Promise.resolve(undefined)),
  markFailed: vi.fn(() => Promise.resolve(undefined)),
  findLeadIdByEmail: vi.fn(() => Promise.resolve(null)),
  logOutreachEvent: vi.fn(() => Promise.resolve({ ok: true as const })),
  resolveOutreachWeekendPolicy: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers()) }));

vi.mock("@saasfly/shared", () => ({
  getNexusAuthContext: mocks.getNexusAuthContext,
  sendEmail: mocks.sendEmail,
}));

vi.mock("@/lib/email/identity", () => ({
  resolveEmailIdentity: () =>
    Promise.resolve({
      from: "documento@example.test",
      fromName: "S'Narai",
      replyTo: null,
      address: "documento@example.test",
      status: "default",
    }),
}));

vi.mock("@/lib/governance/autonomy", () => ({
  normalizeOrgSlug: (value: string) => String(value ?? "").toLowerCase().replace(/^org_/, ""),
}));

vi.mock("@/lib/outreach/repo", () => ({
  ensureOutreachSchema: () => Promise.resolve(undefined),
  getProposal: mocks.getProposal,
  claimProposal: mocks.claimProposal,
  rejectProposal: mocks.rejectProposal,
  markSent: mocks.markSent,
  markFailed: mocks.markFailed,
  findLeadIdByEmail: mocks.findLeadIdByEmail,
  logOutreachEvent: mocks.logOutreachEvent,
  sql: () => ({ begin: (fn: (tx: unknown) => Promise<unknown>) => fn({}) }),
}));

vi.mock("@/lib/outreach/weekend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/outreach/weekend")>();
  return { ...actual, resolveOutreachWeekendPolicy: mocks.resolveOutreachWeekendPolicy };
});

const { POST } = await import("../route");

const SATURDAY = "2026-12-12T20:45:00.000Z"; // sábado 14:45 CDMX
const MONDAY = "2026-12-14T20:45:00.000Z"; // lunes 14:45 CDMX

interface SendBody {
  ok: boolean;
  code?: string;
  sent?: boolean;
  error?: string;
  decision?: string;
  resumeAt?: string;
  proposal?: { id: string; status: string };
}

function request(decision: "APPROVE" | "REJECT") {
  return new NextRequest(`http://localhost/api/v1/admin/outreach/${draftRow.id}`, {
    method: "POST",
    body: JSON.stringify({ decision }),
    headers: { "content-type": "application/json" },
  });
}

const params = { params: Promise.resolve({ id: draftRow.id }) };

describe("envío de outreach · candado de fin de semana", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mocks.getProposal.mockResolvedValue(draftRow);
    mocks.claimProposal.mockResolvedValue({ ...draftRow, status: "approved" });
    mocks.rejectProposal.mockResolvedValue({ ...draftRow, status: "rejected" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("un sábado con la política cerrada responde 409 WEEKEND_HOLD y no envía", async () => {
    vi.setSystemTime(new Date(SATURDAY));
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const response = await POST(request("APPROVE"), params);
    const body = (await response.json()) as SendBody;

    expect(response.status).toBe(409);
    expect(body.code).toBe("WEEKEND_HOLD");
    expect(body.sent).toBe(false);
    expect(body.error).toContain("Se enviará el lunes");
    expect(body.resumeAt).toBe("2026-12-14T06:00:00.000Z");
    // La propuesta no se pierde: sigue en draft y nadie la reclamó.
    expect(body.proposal).toEqual({ id: draftRow.id, status: "draft" });
    expect(mocks.claimProposal).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("el domingo también se detiene", async () => {
    vi.setSystemTime(new Date("2026-12-13T16:00:00.000Z"));
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const response = await POST(request("APPROVE"), params);
    expect(response.status).toBe(409);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("el lunes envía con el flujo normal", async () => {
    vi.setSystemTime(new Date(MONDAY));
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const response = await POST(request("APPROVE"), params);
    const body = (await response.json()) as SendBody;

    expect(response.status).toBe(200);
    expect(body.sent).toBe(true);
    expect(mocks.claimProposal).toHaveBeenCalled();
    expect(mocks.sendEmail).toHaveBeenCalled();
  });

  it("un tenant que abrió la política envía el sábado", async () => {
    vi.setSystemTime(new Date(SATURDAY));
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: true, source: "tenant" });

    const response = await POST(request("APPROVE"), params);
    expect(response.status).toBe(200);
    expect(mocks.sendEmail).toHaveBeenCalled();
  });

  it("rechazar nunca se bloquea: no escribe a nadie", async () => {
    vi.setSystemTime(new Date(SATURDAY));
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const response = await POST(request("REJECT"), params);
    const body = (await response.json()) as SendBody;

    expect(response.status).toBe(200);
    expect(body.decision).toBe("REJECT");
    expect(mocks.rejectProposal).toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    // La política ni se consulta: rechazar no envía.
    expect(mocks.resolveOutreachWeekendPolicy).not.toHaveBeenCalled();
  });
});
