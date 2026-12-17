import { describe, expect, it, vi, beforeEach } from "vitest";

const processMock = vi.fn(async () => ({ checked: 2, sent: 1, failed: 0 }));

vi.mock("@/lib/nexus/client-onboarding-emails", () => ({
  processClientOnboardingEmails: (...args: any[]) => processMock(...args as []),
  sendQuestionnaireReminders: vi.fn(async () => ({ checked: 1, sent: 0, failed: 0 })),
}));

import { GET } from "../route";

function request(headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/cron/client-onboarding", { headers }) as any;
}

describe("GET /api/cron/client-onboarding", () => {
  beforeEach(() => {
    processMock.mockClear();
    delete process.env.CRON_SECRET;
  });

  it("rechaza con 401 en producción sin CRON_SECRET", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const res = await GET(request());
    expect(res.status).toBe(401);
    expect(processMock).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("procesa la cola con el Bearer de CRON_SECRET", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "secreto-cron");
    const res = await GET(request({ authorization: "Bearer secreto-cron" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      checked: 2,
      sent: 1,
      failed: 0,
      reminders: { checked: 1, sent: 0, failed: 0 },
    });
    expect(processMock).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });
});
