import { NextRequest, NextResponse } from "next/server";
import { db } from "@saasfly/db-core";
import { meetings, meetingParticipants } from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import {
  isMeetingHost,
  resolveRoomActor,
  roomPresenceIdentity,
} from "@/lib/meet/room-credentials";
import {
  decideLobbyEntry,
  getLobbyEntry,
  heartbeatLobbyEntry,
  leaveLobbyEntry,
  listRoomOccupants,
  listWaitingLobbyEntries,
  lobbyDisplayNameFromIdentifier,
  touchLobbyEntry,
} from "@/lib/meet/lobby";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 🚪 Sala de espera de Sovereign Meet
 * ==================================
 * GET  /api/v1/meet/lobby?meetingId=…&ref=…
 *   - Host: lista de solicitudes en espera + ocupantes actuales de la sala.
 *   - Invitado: sólo su propia solicitud (waiting/admitted/denied/left).
 *
 * POST /api/v1/meet/lobby { meetingId, ref, event }
 *   - Invitado: event = request | heartbeat | leave
 *   - Host:     event = admit | deny + entryId
 *
 * Autoridad: `resolveRoomActor` (sesión Nexus o joinRef firmado). El host se
 * reconoce contra `meetings.hostCollaboratorId`; nunca se acepta del body.
 */

async function loadMeeting(actor: { meetingId: string; orgId: string | null }) {
  const [meeting] = await db
    .select()
    .from(meetings)
    .where(
      actor.orgId
        ? and(eq(meetings.id, actor.meetingId), eq(meetings.canonicalOrgId, actor.orgId))
        : eq(meetings.id, actor.meetingId)
    )
    .limit(1);
  return meeting ?? null;
}

async function resolveGuestDisplayName(
  meetingId: string,
  participantId: string | null
): Promise<string | null> {
  if (!participantId) return null;
  try {
    const [participant] = await db
      .select({
        email: meetingParticipants.email,
        identityId: meetingParticipants.identityId,
      })
      .from(meetingParticipants)
      .where(
        and(
          eq(meetingParticipants.id, participantId),
          eq(meetingParticipants.meetingId, meetingId)
        )
      )
      .limit(1);
    if (!participant) return null;
    return (
      lobbyDisplayNameFromIdentifier(participant.email) ??
      lobbyDisplayNameFromIdentifier(participant.identityId)
    );
  } catch (error) {
    console.error("[MeetLobby] No se pudo resolver el nombre del invitado:", error);
    return null;
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  try {
    const { actor, error } = await resolveRoomActor(
      req.headers,
      url.searchParams.get("ref"),
      url.searchParams.get("meetingId")
    );
    if (error || !actor) {
      const failure = error ?? { status: 401, code: "UNAUTHORIZED", message: "No autorizado" };
      return NextResponse.json(
        { error: failure.message, code: failure.code },
        { status: failure.status }
      );
    }

    const meeting = await loadMeeting(actor);
    if (!meeting) {
      return NextResponse.json(
        { error: "Reunión no encontrada", code: "MEETING_NOT_FOUND" },
        { status: 404 }
      );
    }

    const identity = roomPresenceIdentity(actor);
    const host = isMeetingHost(meeting, actor.actorCollaboratorId);

    if (host) {
      const [waiting, inRoom] = await Promise.all([
        listWaitingLobbyEntries(meeting.id),
        listRoomOccupants(meeting.id, meeting.hostCollaboratorId),
      ]);
      return NextResponse.json({
        role: "host",
        meetingStatus: meeting.status,
        waiting,
        inRoom,
      });
    }

    const entry = await getLobbyEntry({ meetingId: meeting.id, identity });
    return NextResponse.json({
      role: "participant",
      meetingStatus: meeting.status,
      status: entry?.status ?? "none",
      entry,
    });
  } catch (error) {
    console.error("[MeetLobby] GET error:", error);
    return NextResponse.json({ error: "Error interno", code: "INTERNAL" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: { meetingId?: unknown; ref?: unknown; event?: unknown; entryId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body inválido", code: "INVALID_BODY" }, { status: 400 });
  }

  const event = typeof body.event === "string" ? body.event : "";
  if (!["request", "heartbeat", "leave", "admit", "deny"].includes(event)) {
    return NextResponse.json(
      { error: "event inválido", code: "INVALID_EVENT" },
      { status: 400 }
    );
  }

  try {
    const { actor, error } = await resolveRoomActor(req.headers, body.ref, body.meetingId);
    if (error || !actor) {
      const failure = error ?? { status: 401, code: "UNAUTHORIZED", message: "No autorizado" };
      return NextResponse.json(
        { error: failure.message, code: failure.code },
        { status: failure.status }
      );
    }

    const meeting = await loadMeeting(actor);
    if (!meeting) {
      return NextResponse.json(
        { error: "Reunión no encontrada", code: "MEETING_NOT_FOUND" },
        { status: 404 }
      );
    }

    if (meeting.status === "cancelled" || meeting.status === "ended") {
      return NextResponse.json(
        { error: "La reunión no está activa", code: "MEETING_NOT_ACTIVE" },
        { status: 409 }
      );
    }

    const host = isMeetingHost(meeting, actor.actorCollaboratorId);

    if (event === "admit" || event === "deny") {
      if (!host) {
        return NextResponse.json(
          { error: "Solo el anfitrión puede admitir o rechazar", code: "HOST_ONLY" },
          { status: 403 }
        );
      }
      const entryId = typeof body.entryId === "string" ? body.entryId.trim() : "";
      if (!entryId) {
        return NextResponse.json(
          { error: "entryId es requerido", code: "MISSING_ENTRY_ID" },
          { status: 400 }
        );
      }
      const updated = await decideLobbyEntry({
        meetingId: meeting.id,
        entryId,
        decision: event === "admit" ? "admit" : "deny",
        decidedBy: actor.actorCollaboratorId,
      });
      if (!updated) {
        return NextResponse.json(
          { error: "La solicitud ya no está en espera", code: "ENTRY_NOT_WAITING" },
          { status: 409 }
        );
      }
      return NextResponse.json({ ok: true, entry: updated });
    }

    if (host) {
      return NextResponse.json(
        { error: "El anfitrión no usa la sala de espera", code: "HOST_NOT_IN_LOBBY" },
        { status: 400 }
      );
    }

    const identity = roomPresenceIdentity(actor);

    if (event === "leave") {
      await leaveLobbyEntry({ meetingId: meeting.id, identity });
      return NextResponse.json({ ok: true, status: "left" });
    }

    if (event === "heartbeat") {
      const heartbeat = await heartbeatLobbyEntry({ meetingId: meeting.id, identity });
      return NextResponse.json({
        ok: true,
        status: heartbeat?.status ?? "none",
        entry: heartbeat,
      });
    }

    const displayName = await resolveGuestDisplayName(meeting.id, actor.participantId);
    const entry = await touchLobbyEntry({
      meetingId: meeting.id,
      participantId: actor.participantId,
      identity,
      displayName,
    });
    return NextResponse.json({ ok: true, status: entry.status, entry });
  } catch (error) {
    console.error("[MeetLobby] POST error:", error);
    return NextResponse.json({ error: "Error interno", code: "INTERNAL" }, { status: 500 });
  }
}
