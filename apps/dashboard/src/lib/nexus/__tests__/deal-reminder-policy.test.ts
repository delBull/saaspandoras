import { describe, expect, it } from "vitest";
import {
  REMINDER_ELIGIBLE_STATUSES,
  isReminderEligibleStatus,
} from "../deal-reminder-policy";

describe("deal-reminder-policy", () => {
  it("REM-01: una sala DRAFT nunca recibe recordatorio de firma", () => {
    expect(REMINDER_ELIGIBLE_STATUSES).not.toContain("DRAFT");
    expect(isReminderEligibleStatus("DRAFT")).toBe(false);
  });

  it("REM-02: sólo salas enviadas o en revisión son elegibles", () => {
    expect(isReminderEligibleStatus("PROPOSAL_SENT")).toBe(true);
    expect(isReminderEligibleStatus("REVIEW")).toBe(true);
    expect(isReminderEligibleStatus("SIGNED")).toBe(false);
    expect(isReminderEligibleStatus("PUBLISHED")).toBe(false);
  });
});
