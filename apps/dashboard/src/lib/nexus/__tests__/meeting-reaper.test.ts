import { describe, it, expect } from "vitest";
import {
  isStaleLiveMeeting,
  shouldCloseIdleMeeting,
  summarizePresence,
} from "../meeting-reaper";

const NOW = new Date("2026-11-19T18:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60 * 1000);
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60 * 1000);

describe("🧹 Reaper de reuniones live colgadas", () => {
  it("RPR-01: live sin endsAt y más de 2 h → stale", () => {
    expect(isStaleLiveMeeting({ status: "live", startsAt: hoursAgo(3), endsAt: null }, NOW)).toBe(true);
  });

  it("RPR-02: live sin endsAt y menos de 2 h → todavía no", () => {
    expect(isStaleLiveMeeting({ status: "live", startsAt: hoursAgo(1), endsAt: null }, NOW)).toBe(false);
  });

  it("RPR-03: live con endsAt hace más de 30 min → stale", () => {
    expect(
      isStaleLiveMeeting({ status: "live", startsAt: hoursAgo(3), endsAt: hoursAgo(1) }, NOW)
    ).toBe(true);
  });

  it("RPR-04: live con endsAt hace 10 min → respeta la gracia de 30 min", () => {
    expect(
      isStaleLiveMeeting({ status: "live", startsAt: hoursAgo(1), endsAt: minutesAgo(10) }, NOW)
    ).toBe(false);
  });

  it("RPR-05: scheduled/ended nunca se reapean por esta vía", () => {
    expect(isStaleLiveMeeting({ status: "scheduled", startsAt: hoursAgo(5) }, NOW)).toBe(false);
    expect(isStaleLiveMeeting({ status: "ended", startsAt: hoursAgo(5), endsAt: hoursAgo(4) }, NOW)).toBe(false);
  });

  it("RPR-06: live sin startsAt no se toca (no se inventa fecha)", () => {
    expect(isStaleLiveMeeting({ status: "live", startsAt: null, endsAt: null }, NOW)).toBe(false);
  });
});

describe("🧹 Reaper por sala vacía (reuniones terminadas)", () => {
  const emptyAfter = (minutes: number) => {
    const t = minutesAgo(minutes);
    return summarizePresence([{ lastSeenAt: t, leftAt: t }], NOW);
  };

  it("RPR-07: scheduled ya terminada, con presencia previa y nadie activo → se cierra", () => {
    const meeting = {
      status: "scheduled",
      startsAt: minutesAgo(70),
      endsAt: minutesAgo(10),
    };
    expect(shouldCloseIdleMeeting(meeting, emptyAfter(5), NOW, { emptyGraceMs: 0 })).toBe(true);
  });

  it("RPR-08: scheduled con el host todavía dentro → NO se cierra", () => {
    const meeting = {
      status: "scheduled",
      startsAt: minutesAgo(30),
      endsAt: minutesAgo(10),
    };
    const active = summarizePresence(
      [{ lastSeenAt: minutesAgo(0), leftAt: null }],
      NOW
    );
    expect(shouldCloseIdleMeeting(meeting, active, NOW, { emptyGraceMs: 0 })).toBe(false);
  });

  it("RPR-09: scheduled futura sin presencia → NO se toca", () => {
    const meeting = {
      status: "scheduled",
      startsAt: new Date(NOW.getTime() + 60 * 60 * 1000),
      endsAt: new Date(NOW.getTime() + 90 * 60 * 1000),
    };
    expect(shouldCloseIdleMeeting(meeting, summarizePresence([], NOW), NOW)).toBe(false);
  });

  it("RPR-10: live con presencia previa y nadie activo → se cierra al instante si grace=0", () => {
    const meeting = { status: "live", startsAt: minutesAgo(20), endsAt: null };
    const presence = summarizePresence(
      [{ lastSeenAt: minutesAgo(0), leftAt: new Date(NOW.getTime() - 5_000) }],
      NOW
    );
    expect(shouldCloseIdleMeeting(meeting, presence, NOW, { emptyGraceMs: 0 })).toBe(true);
    // En cron con gracia de 60 s todavía no (evita cerrar en un reload).
    expect(shouldCloseIdleMeeting(meeting, presence, NOW, { emptyGraceMs: 60_000 })).toBe(false);
  });

  it("RPR-11: live sin historial de presencia espera 15 min, no se cierra de inmediato", () => {
    const recent = { status: "live", startsAt: minutesAgo(5), endsAt: null };
    const old = { status: "live", startsAt: minutesAgo(20), endsAt: null };
    const none = summarizePresence([], NOW);
    expect(shouldCloseIdleMeeting(recent, none, NOW)).toBe(false);
    expect(shouldCloseIdleMeeting(old, none, NOW)).toBe(true);
  });
});
