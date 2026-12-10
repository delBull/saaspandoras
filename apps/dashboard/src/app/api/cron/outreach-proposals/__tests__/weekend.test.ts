import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Corrida en seco del cron de propuestas.
 *
 * La prueba vale sólo si falla cuando el candado desaparece: por eso verifica
 * que en sábado **no se lee la bandeja y no se inserta nada**, no sólo el texto
 * de la respuesta.
 */

const mocks = vi.hoisted(() => ({
  ensureOutreachSchema: vi.fn(() => Promise.resolve(undefined)),
  insertDraft: vi.fn(() => Promise.resolve({ id: "propuesta-1" })),
  orgsWithProspects: vi.fn(() => Promise.resolve(["snarai"])),
  prospectsWithoutProposal: vi.fn(() =>
    Promise.resolve([
      {
        id: "00000000-0000-4000-8000-000000000001",
        canonical_org_id: "snarai",
        company: "Fondo de prueba",
        person_name: "Ana",
        role: "Directora",
        email: "ana@example.test",
        email_status: "VALID",
        door: "family_office",
        country: "US",
        state: "CA",
        source_type: "form_d",
        source_url: "https://example.test/form-d",
        source_title: "Form D",
        publisher: "SEC",
        published_at: null,
        confidence: 0.9,
        extraction: "{}",
        job_region: null,
      },
    ]),
  ),
  composeOutreach: vi.fn(() => ({ ok: false as const, reason: "MISSING_EMAIL" as const })),
  resolveOutreachWeekendPolicy: vi.fn(),
}));

vi.mock("@/lib/outreach/repo", () => ({
  ensureOutreachSchema: mocks.ensureOutreachSchema,
  insertDraft: mocks.insertDraft,
  orgsWithProspects: mocks.orgsWithProspects,
  prospectsWithoutProposal: mocks.prospectsWithoutProposal,
}));

vi.mock("@/lib/outreach/composer", () => ({ composeOutreach: mocks.composeOutreach }));
vi.mock("@/lib/outreach/variants", () => ({ createVariantTracker: () => ({}) }));
vi.mock("@/lib/content/humanizer-gate", () => ({
  resolveHumanizerPolicy: () => Promise.resolve({ minScore: 60, source: "default" }),
}));
vi.mock("@/lib/content/humanizer-log", () => ({
  logHumanizerScore: () => Promise.resolve({ ok: true }),
}));
vi.mock("@/lib/email/identity", () => ({
  resolveEmailIdentity: () =>
    Promise.resolve({
      from: "documento@example.test",
      fromName: null,
      replyTo: null,
      address: "documento@example.test",
      status: "default",
    }),
}));

// Se conserva la lógica real de calendario; sólo se sustituye la lectura de la
// política del tenant, que necesita base.
vi.mock("@/lib/outreach/weekend", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/outreach/weekend")>();
  return { ...actual, resolveOutreachWeekendPolicy: mocks.resolveOutreachWeekendPolicy };
});

const { GET } = await import("../route");

const SATURDAY = "2026-12-12T20:45:00.000Z"; // sábado 14:45 CDMX
const MONDAY = "2026-12-14T20:45:00.000Z"; // lunes 14:45 CDMX

interface CronBody {
  ok: boolean;
  skipped?: string;
  sent: number;
  date?: string;
  resumeAt?: string;
  message?: string;
  orgs: number;
  heldOrgs?: string[];
}

function request(at: string) {
  return new NextRequest(`http://localhost/api/cron/outreach-proposals?at=${at}`);
}

async function run(at: string): Promise<CronBody> {
  const response = await GET(request(at));
  return (await response.json()) as CronBody;
}

describe("cron outreach-proposals · candado de fin de semana", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("en sábado se salta la corrida y no crea propuestas", async () => {
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const response = await GET(request(SATURDAY));
    const body = (await response.json()) as CronBody;

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.skipped).toBe("WEEKEND");
    expect(body.date).toBe("2026-12-12");
    expect(body.resumeAt).toBe("2026-12-14T06:00:00.000Z");
    expect(body.message).toContain("Se enviará el lunes");
    expect(body.orgs).toBe(0);
    expect(body.heldOrgs).toEqual(["snarai"]);

    // Lo que de verdad prueba el candado:
    expect(mocks.prospectsWithoutProposal).not.toHaveBeenCalled();
    expect(mocks.composeOutreach).not.toHaveBeenCalled();
    expect(mocks.insertDraft).not.toHaveBeenCalled();
  });

  it("el domingo también se salta", async () => {
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const body = await run("2026-12-13T16:00:00.000Z");
    expect(body.skipped).toBe("WEEKEND");
    expect(mocks.prospectsWithoutProposal).not.toHaveBeenCalled();
  });

  it("en lunes la corrida prepara propuestas", async () => {
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: false, source: "default" });

    const body = await run(MONDAY);

    expect(body.skipped).toBeUndefined();
    expect(mocks.prospectsWithoutProposal).toHaveBeenCalledWith("snarai", 25);
    expect(mocks.composeOutreach).toHaveBeenCalled();
  });

  it("un tenant con la política abierta corre el sábado", async () => {
    mocks.resolveOutreachWeekendPolicy.mockResolvedValue({ allowWeekend: true, source: "tenant" });

    const body = await run(SATURDAY);

    expect(body.skipped).toBeUndefined();
    expect(mocks.prospectsWithoutProposal).toHaveBeenCalledWith("snarai", 25);
  });
});
