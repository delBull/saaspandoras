// @ts-ignore
import { describe, it, expect } from "vitest";
import {
  nextRecurrenceDate,
  parseAgendaCommand,
  parseReminderActionCommand,
  parseReminderCommand,
  parseReminderWhen,
} from "../personal-reminders";

const NOW = new Date("2026-12-24T18:00:00.000Z"); // 24 dic 12:00 CDMX (jueves)

describe("natural reminder/agenda parsing", () => {
  it("parses natural weekday/time in CDMX", () => {
    const d = parseReminderWhen("lunes 28 a las 10am", NOW);
    expect(d?.toISOString()).toBe("2026-12-28T16:00:00.000Z");
  });

  it("parses natural reminder without pipes", () => {
    const parsed = parseReminderCommand("recuérdame llamar a Félix el lunes 28 a las 10am", NOW);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.title).toBe("llamar a Félix");
      expect(parsed.remindAt.toISOString()).toBe("2026-12-28T16:00:00.000Z");
      expect(parsed.recurrence).toBeNull();
    }
  });

  it("parses natural agenda without pipes", () => {
    const parsed = parseAgendaCommand("con Félix el lunes 28 a las 10am", NOW);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.title).toBe("Reunión con Félix");
      expect(parsed.when.toISOString()).toBe("2026-12-28T16:00:00.000Z");
      expect(parsed.durationMinutes).toBe(30);
    }
  });

  it("keeps strict pipe agenda and reminder formats", () => {
    const agenda = parseAgendaCommand("Llamada Félix | 2026-12-28 10:00 | 45 | felix@example.com", NOW);
    expect(agenda.ok).toBe(true);
    if (agenda.ok) {
      expect(agenda.title).toBe("Llamada Félix");
      expect(agenda.durationMinutes).toBe(45);
      expect(agenda.participantEmails).toEqual(["felix@example.com"]);
    }
    const rem = parseReminderCommand("llamar a Luis | mañana 09:00 | whatsapp, discord", NOW);
    expect(rem.ok).toBe(true);
    if (rem.ok) {
      expect(rem.channels).toEqual(["whatsapp", "discord"]);
    }
  });

  it("parses mañana / pasado mañana and d/m", () => {
    expect(parseReminderWhen("mañana a las 9", NOW)?.toISOString()).toBe("2026-12-25T15:00:00.000Z");
    expect(parseReminderWhen("27/12/2026 10:00", NOW)?.toISOString()).toBe("2026-12-27T16:00:00.000Z");
    expect(parseReminderWhen("27 de diciembre a las 10:00", NOW)?.toISOString()).toBe("2026-12-27T16:00:00.000Z");
  });

  it("parses idiomatic clock forms in CDMX", () => {
    expect(parseReminderWhen("mañana a las 10 de la mañana", NOW)?.toISOString()).toBe("2026-12-25T16:00:00.000Z");
    expect(parseReminderWhen("mañana a las 10 y media", NOW)?.toISOString()).toBe("2026-12-25T16:30:00.000Z");
    expect(parseReminderWhen("mañana a las 6 de la tarde", NOW)?.toISOString()).toBe("2026-12-26T00:00:00.000Z");
    expect(parseReminderWhen("mañana a las 10:15am", NOW)?.toISOString()).toBe("2026-12-25T16:15:00.000Z");
    expect(parseReminderWhen("mañana al mediodía", NOW)?.toISOString()).toBe("2026-12-25T18:00:00.000Z");
    expect(parseReminderWhen("en 2 semanas", NOW)?.toISOString()).toBe("2027-01-07T18:00:00.000Z");
  });

  it("rejects stray numbers and past dates instead of guessing", () => {
    expect(parseReminderWhen("10", NOW)).toBeNull();
    expect(parseReminderWhen("ayer a las 9", NOW)).not.toBeNull();
    const past = parseReminderCommand("recuérdame algo ayer a las 9", NOW);
    expect(past.ok).toBe(false);
    const pastAgenda = parseAgendaCommand("con Félix ayer a las 10", NOW);
    expect(pastAgenda.ok).toBe(false);
  });

  it("parses recurring reminders (daily / weekly)", () => {
    const daily = parseReminderCommand("recuérdame tomar agua todos los días a las 9am", NOW);
    expect(daily.ok).toBe(true);
    if (daily.ok) {
      expect(daily.recurrence).toBe("daily");
      expect(daily.title).toBe("tomar agua");
      // 9am CDMX ya pasó hoy (12:00), así que empieza mañana.
      expect(daily.remindAt.toISOString()).toBe("2026-12-25T15:00:00.000Z");
    }
    const weekly = parseReminderCommand("recuérdame llamar a Luis todos los lunes a las 9am", NOW);
    expect(weekly.ok).toBe(true);
    if (weekly.ok) {
      expect(weekly.recurrence).toBe("weekly");
      expect(weekly.title).toBe("llamar a Luis");
      expect(weekly.remindAt.toISOString()).toBe("2026-12-28T15:00:00.000Z");
    }
  });

  it("computes next recurrence strictly in the future", () => {
    const base = new Date("2026-12-24T15:00:00.000Z");
    expect(nextRecurrenceDate(base, "daily", NOW).toISOString()).toBe("2026-12-25T15:00:00.000Z");
    expect(nextRecurrenceDate(base, "weekly", NOW).toISOString()).toBe("2026-12-31T15:00:00.000Z");
  });

  it("parses natural reschedule commands", () => {
    const mejor = parseReminderActionCommand("mejor el martes a las 10", NOW);
    expect(mejor?.action).toBe("snooze");
    if (mejor?.action === "snooze") {
      expect(mejor.ref).toBeNull();
      expect(mejor.until.toISOString()).toBe("2026-12-29T16:00:00.000Z");
    }
    const mover = parseReminderActionCommand("muévelo a las 11", NOW);
    expect(mover?.action).toBe("snooze");
    if (mover?.action === "snooze") {
      expect(mover.ref).toBeNull();
      // 11:00 CDMX ya pasó hoy (12:00) → mañana
      expect(mover.until.toISOString()).toBe("2026-12-25T17:00:00.000Z");
    }
    const porId = parseReminderActionCommand("reprograma 577f252b a las 3pm", NOW);
    expect(porId?.action).toBe("snooze");
    if (porId?.action === "snooze") {
      expect(porId.ref).toBe("577f252b");
      expect(porId.until.toISOString()).toBe("2026-12-24T21:00:00.000Z");
    }
  });

  it("parses natural agenda duration", () => {
    const parsed = parseAgendaCommand("con Félix el lunes 28 a las 10am por 45 minutos", NOW);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.durationMinutes).toBe(45);
    }
    const media = parseAgendaCommand("con Félix el lunes 28 a las 10am media hora", NOW);
    expect(media.ok).toBe(true);
    if (media.ok) expect(media.durationMinutes).toBe(30);
  });
});
