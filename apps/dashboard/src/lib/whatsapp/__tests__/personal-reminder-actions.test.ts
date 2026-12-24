// @ts-ignore
import { describe, it, expect } from "vitest";
import { parseReminderActionCommand, parseSnoozeDuration } from "../personal-reminders";

const NOW = new Date("2026-12-24T18:00:00.000Z");
const UUID = "577f252b-d8a0-4dcc-bab1-38e94ef60ebb";

describe("personal reminder action commands", () => {
  it("parses WhatsApp button ids", () => {
    expect(parseReminderActionCommand(`rem_done:${UUID}`, NOW)).toEqual({ action: "done", ref: UUID });
    expect(parseReminderActionCommand(`rem_ack:${UUID}`, NOW)).toEqual({ action: "ack", ref: UUID });
    const snooze = parseReminderActionCommand(`rem_snooze:${UUID}:24h`, NOW);
    expect(snooze?.action).toBe("snooze");
    if (snooze?.action === "snooze") {
      expect(snooze.ref).toBe(UUID);
      expect(snooze.until.toISOString()).toBe(new Date(NOW.getTime() + 24 * 3_600_000).toISOString());
    }
  });

  it("parses conversational listo/entendido", () => {
    expect(parseReminderActionCommand("listo", NOW)).toEqual({ action: "done", ref: null });
    expect(parseReminderActionCommand("Listo 577f252b", NOW)).toEqual({ action: "done", ref: "577f252b" });
    expect(parseReminderActionCommand("entendido", NOW)).toEqual({ action: "ack", ref: null });
    expect(parseReminderActionCommand("hermes, entendido 577f", NOW)).toEqual({ action: "ack", ref: "577f" });
  });

  it("parses mantener with default and custom snooze", () => {
    const def = parseReminderActionCommand("mantener", NOW);
    expect(def?.action).toBe("snooze");
    if (def?.action === "snooze") {
      expect(def.ref).toBeNull();
      expect(def.until.toISOString()).toBe(new Date(NOW.getTime() + 24 * 3_600_000).toISOString());
    }
    const four = parseReminderActionCommand("mantener 4h", NOW);
    if (four?.action === "snooze") {
      expect(four.ref).toBeNull();
      expect(four.until.toISOString()).toBe(new Date(NOW.getTime() + 4 * 3_600_000).toISOString());
    }
    const specific = parseReminderActionCommand("mantener 577f252b 2d", NOW);
    if (specific?.action === "snooze") {
      expect(specific.ref).toBe("577f252b");
      expect(specific.until.toISOString()).toBe(new Date(NOW.getTime() + 2 * 86_400_000).toISOString());
    }
  });

  it("ignores unrelated messages", () => {
    expect(parseReminderActionCommand("hola hermes", NOW)).toBeNull();
    expect(parseReminderActionCommand("recuérdame: llamar a Luis | mañana 09:00 | whatsapp", NOW)).toBeNull();
  });

  it("parses snooze durations", () => {
    expect(parseSnoozeDuration("", NOW)?.toISOString()).toBe(new Date(NOW.getTime() + 24 * 3_600_000).toISOString());
    expect(parseSnoozeDuration("30 min", NOW)?.toISOString()).toBe(new Date(NOW.getTime() + 30 * 60_000).toISOString());
    expect(parseSnoozeDuration("en 2 horas", NOW)?.toISOString()).toBe(new Date(NOW.getTime() + 2 * 3_600_000).toISOString());
  });
});
