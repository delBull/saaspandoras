import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  signClientOnboardingToken,
  verifyClientOnboardingToken,
} from "../client-onboarding-token";

describe("client-onboarding-token", () => {
  beforeEach(() => {
    vi.stubEnv("CLIENT_ONBOARDING_SECRET", "secreto-onboarding-test");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("TOK-01: firma y verifica el alta de un cliente aceptado", () => {
    const token = signClientOnboardingToken(
      { clientId: "client-1", dealPublicId: "PDR-63C2E9", email: "eduardo@example.com" },
      1_700_000_000_000,
    );
    expect(token).toBeTruthy();
    const payload = verifyClientOnboardingToken(token, 1_700_000_000_000);
    expect(payload).toMatchObject({
      clientId: "client-1",
      dealPublicId: "PDR-63C2E9",
      email: "eduardo@example.com",
    });
  });

  it("TOK-02: rechaza token alterado o expirado", () => {
    const now = 1_700_000_000_000;
    const token = signClientOnboardingToken(
      { clientId: "client-1", dealPublicId: "PDR-63C2E9", email: "eduardo@example.com" },
      now,
      1,
    )!;
    expect(verifyClientOnboardingToken(`${token}x`, now)).toBeNull();
    const expired = verifyClientOnboardingToken(token, now + 2 * 24 * 60 * 60 * 1000);
    expect(expired).toBeNull();
  });

  it("TOK-03: sin secreto falla cerrado", () => {
    vi.stubEnv("CLIENT_ONBOARDING_SECRET", "");
    vi.stubEnv("EMAIL_UNSUBSCRIBE_SECRET", "");
    vi.stubEnv("CRON_SECRET", "");
    expect(
      signClientOnboardingToken({ clientId: "c", dealPublicId: "P", email: "a@b.com" }),
    ).toBeNull();
    expect(verifyClientOnboardingToken("a.b")).toBeNull();
  });
});
