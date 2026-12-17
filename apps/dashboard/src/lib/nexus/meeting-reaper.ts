import { db } from "@saasfly/db";
import { meetings, meetingPresenceSessions } from "@saasfly/db/schema";
import { and, eq, inArray, isNull } from "@saasfly/db-core";

/**
 * 🧹 Reaper de reuniones colgadas (Sovereign Meet).
 *
 * Dos redes de seguridad:
 *   1. Tiempo: `live` sin `endsAt` > 2 h, o `live` con `endsAt` vencido hace > 30 min.
 *   2. Sala vacía: el host cerró la pestaña / salió sin pulsar Finalizar, o una
 *      reunión programada ya pasó su horario y nadie está dentro. Si no hay
 *      presencia fresca, la reunión se marca `ended` para que desaparezca de
 *      "Ahora"/"Programadas" en `/nexus/agenda`.
 *
 * Reglas de sala vacía:
 *   - Presencia activa = sesión sin `leftAt` con `lastSeenAt` < 90 s.
 *   - `live`/`scheduled` con historial de presencia y nadie activo → cerrable
 *     tras la gracia de vacío (0 al abrir la agenda del host, 60 s en cron).
 *   - `scheduled` sin historial: sólo se cierra si pasó `endsAt` + 5 min.
 *   - `scheduled` futura nunca se toca.
 *
 * Al reap: `ended`, `followUpEnabled = false` (no dispara correos por sorpresa)
 * y cierra las sesiones de presencia abiertas. No borra nada.
 */
const NO_END_STALE_MS = 2 * 60 * 60 * 1000;
const END_GRACE_MS = 30 * 60 * 1000;
export const ACTIVE_PRESENCE_MS = 90_000;
export const EMPTY_ROOM_GRACE_MS = 60_000;
export const SCHEDULED_END_GRACE_MS = 5 * 60 * 1000;
export const NO_PRESENCE_LIVE_GRACE_MS = 15 * 60 * 1000;
const START_TOLERANCE_MS = 60_000;

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export interface ReaperMeeting {
  status?: string | null;
  startsAt?: Date | string | null;
  startedAt?: Date | string | null;
  endsAt?: Date | string | null;
}

export interface MeetingPresenceInfo {
  active: boolean;
  hasAnySession: boolean;
  lastActivityAt: Date | null;
}

export function isStaleLiveMeeting(
  meeting: ReaperMeeting,
  now: Date = new Date()
): boolean {
  if (meeting.status !== "live") return false;

  const endsAt = toDate(meeting.endsAt);
  if (endsAt) {
    return endsAt.getTime() < now.getTime() - END_GRACE_MS;
  }

  const startsAt = toDate(meeting.startsAt);
  if (!startsAt) return false;
  return startsAt.getTime() < now.getTime() - NO_END_STALE_MS;
}

export function summarizePresence(
  sessions: Array<{ leftAt?: Date | string | null; lastSeenAt?: Date | string | null }>,
  now: Date = new Date()
): MeetingPresenceInfo {
  let active = false;
  let lastActivityAt: Date | null = null;
  const freshnessFloor = now.getTime() - ACTIVE_PRESENCE_MS;

  for (const session of sessions) {
    const lastSeen = toDate(session.lastSeenAt);
    const left = toDate(session.leftAt);
    if (!left && lastSeen && lastSeen.getTime() >= freshnessFloor) {
      active = true;
    }
    const activity = left ?? lastSeen;
    if (activity && (!lastActivityAt || activity.getTime() > lastActivityAt.getTime())) {
      lastActivityAt = activity;
    }
  }

  return { active, hasAnySession: sessions.length > 0, lastActivityAt };
}

export interface IdleCloseOptions {
  emptyGraceMs?: number;
}

/**
 * ¿Debe cerrarse esta reunión porque ya terminó / la sala quedó vacía?
 * Función pura para poder probarla sin DB.
 */
export function shouldCloseIdleMeeting(
  meeting: ReaperMeeting,
  presence: MeetingPresenceInfo,
  now: Date = new Date(),
  options: IdleCloseOptions = {}
): boolean {
  const status = meeting.status;
  if (status !== "live" && status !== "scheduled") return false;
  if (presence.active) return false;

  const emptyGraceMs = options.emptyGraceMs ?? EMPTY_ROOM_GRACE_MS;
  const emptySince =
    presence.lastActivityAt !== null
      ? presence.lastActivityAt.getTime() < now.getTime() - emptyGraceMs
      : false;

  const startsAt = toDate(meeting.startsAt);
  const startedAt = toDate(meeting.startedAt);
  const beginAt = startedAt ?? startsAt;

  if (status === "live") {
    if (isStaleLiveMeeting(meeting, now)) return true;
    if (!beginAt) return false;
    if (presence.hasAnySession) return emptySince;
    return beginAt.getTime() < now.getTime() - NO_PRESENCE_LIVE_GRACE_MS;
  }

  // scheduled
  const endsAt = toDate(meeting.endsAt);
  if (startsAt && startsAt.getTime() > now.getTime() + START_TOLERANCE_MS) {
    return false;
  }
  if (endsAt && endsAt.getTime() < now.getTime() - SCHEDULED_END_GRACE_MS) {
    return true;
  }
  if (presence.hasAnySession) {
    return Boolean(beginAt) && emptySince;
  }
  if (endsAt) return false;
  if (!beginAt) return false;
  return beginAt.getTime() < now.getTime() - NO_END_STALE_MS;
}

export interface ReapOptions extends IdleCloseOptions {
  orgId?: string;
  hostCollaboratorId?: number;
}

export async function reapStaleLiveMeetings(
  now: Date = new Date(),
  options: ReapOptions = {}
): Promise<{ reaped: number }> {
  const filters = [
    inArray(meetings.status, ["scheduled", "live"]),
    isNull(meetings.archivedAt),
  ];
  if (options.orgId) filters.push(eq(meetings.canonicalOrgId, options.orgId));
  if (typeof options.hostCollaboratorId === "number") {
    filters.push(eq(meetings.hostCollaboratorId, options.hostCollaboratorId));
  }

  const candidates = await db
    .select({
      id: meetings.id,
      status: meetings.status,
      startsAt: meetings.startsAt,
      startedAt: meetings.startedAt,
      endsAt: meetings.endsAt,
    })
    .from(meetings)
    .where(and(...filters));

  if (candidates.length === 0) return { reaped: 0 };

  const candidateIds = candidates.map((meeting) => meeting.id);
  const sessions = await db
    .select({
      meetingId: meetingPresenceSessions.meetingId,
      leftAt: meetingPresenceSessions.leftAt,
      lastSeenAt: meetingPresenceSessions.lastSeenAt,
    })
    .from(meetingPresenceSessions)
    .where(inArray(meetingPresenceSessions.meetingId, candidateIds));

  const sessionsByMeeting = new Map<
    string,
    Array<{ leftAt: Date | string | null; lastSeenAt: Date | string | null }>
  >();
  for (const session of sessions) {
    const list = sessionsByMeeting.get(session.meetingId) ?? [];
    list.push({ leftAt: session.leftAt, lastSeenAt: session.lastSeenAt });
    sessionsByMeeting.set(session.meetingId, list);
  }

  const staleIds = candidates
    .filter((meeting) =>
      shouldCloseIdleMeeting(
        meeting,
        summarizePresence(sessionsByMeeting.get(meeting.id) ?? [], now),
        now,
        { emptyGraceMs: options.emptyGraceMs }
      )
    )
    .map((meeting) => meeting.id);

  if (staleIds.length === 0) return { reaped: 0 };

  await db.transaction(async (tx) => {
    await tx
      .update(meetings)
      .set({
        status: "ended",
        endedAt: now,
        updatedAt: now,
        // No mandar el correo de cortesía por un cierre automático.
        followUpEnabled: false,
      })
      .where(inArray(meetings.id, staleIds));

    await tx
      .update(meetingPresenceSessions)
      .set({ leftAt: now })
      .where(
        and(
          inArray(meetingPresenceSessions.meetingId, staleIds),
          isNull(meetingPresenceSessions.leftAt)
        )
      );
  });

  console.log(`[MeetingReaper] Reuniones cerradas por inactividad: ${staleIds.join(", ")}`);
  return { reaped: staleIds.length };
}
