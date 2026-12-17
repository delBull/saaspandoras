import jwt from "jsonwebtoken";
import { getNexusAuthContext } from "@saasfly/shared";

/**
 * 🏛️ ARCHITECTURE NOTE: Credenciales de sala (Sovereign Meet)
 * =========================================================
 * Mecanismo único para resolver QUIÉN actúa dentro de una sala, sin confiar en
 * identificadores enviados por el cliente.
 *
 * Dos credenciales aceptadas, ambas verificadas en servidor:
 *   1. Sesión Nexus autenticada (cookies/headers) + `ref` para identificar la sala.
 *   2. `ref` = joinRef HS256 emitido por el servidor (agenda, meet/[meetingId], TMA).
 *
 * El `ref` solo aporta meetingId/orgId/collaboratorId firmados. Nunca se acepta un
 * collaboratorId del body.
 */

export interface RoomActor {
  meetingId: string;
  orgId: string | null;
  /** Identidad que actúa (id de colaborador, o `guest:<meetingId>` para invitados) */
  actorCollaboratorId: string;
  /** meeting_participants.id cuando el invitado entró con su link personal (?p=) */
  participantId: string | null;
  via: "session" | "joinRef";
}

/** `guest:<meetingId>:<participantId>` → participantId */
export function extractParticipantId(collaboratorId: string | number): string | null {
  const value = String(collaboratorId);
  if (!value.startsWith("guest:")) return null;
  const parts = value.split(":");
  if (parts.length < 3) return null;
  const participantId = parts.slice(2).join(":").trim();
  return participantId.length > 0 ? participantId : null;
}

export interface JoinRefClaims {
  meetingId: string;
  collaboratorId: string | number;
  orgId: string;
}

export type RoomActorError = {
  status: number;
  code: string;
  message: string;
};

function verifyJoinRef(ref: string, secret: string): JoinRefClaims | null {
  try {
    return jwt.verify(ref, secret, { algorithms: ["HS256"] }) as JoinRefClaims;
  } catch {
    return null;
  }
}

export async function resolveRoomActor(
  headers: Headers,
  ref: unknown,
  meetingIdFromBody?: unknown
): Promise<{ actor?: RoomActor; error?: RoomActorError }> {
  const secret = process.env.MEET_JOIN_SECRET;
  const refValue = typeof ref === "string" && ref.length > 0 ? ref : null;
  const bodyMeetingId =
    typeof meetingIdFromBody === "string" && /^[0-9a-fA-F-]{36}$/.test(meetingIdFromBody)
      ? meetingIdFromBody
      : null;

  const auth = await getNexusAuthContext(headers);

  if (auth.isAuthenticated && auth.collaboratorId) {
    // Con sesión Nexus la reunión puede identificarse por el body: la autorización
    // real es la relación host↔meeting verificada después contra la DB. El `ref`,
    // si viene, se usa como fuente preferente (nunca como única prueba).
    const claims = refValue && secret ? verifyJoinRef(refValue, secret) : null;
    const meetingId = claims?.meetingId ?? bodyMeetingId;
    if (!meetingId) {
      return { error: { status: 400, code: "MISSING_MEETING_REFERENCE", message: "Falta meetingId o referencia de sala" } };
    }
    return {
      actor: {
        meetingId,
        orgId: claims?.orgId ?? auth.canonicalOrgId ?? null,
        actorCollaboratorId: String(auth.collaboratorId),
        participantId: claims ? extractParticipantId(claims.collaboratorId) : null,
        via: "session",
      },
    };
  }

  if (!refValue || !secret) {
    return { error: { status: 401, code: "UNAUTHORIZED", message: "No autorizado" } };
  }
  const claims = verifyJoinRef(refValue, secret);
  if (!claims) {
    return { error: { status: 403, code: "INVALID_JOIN_REF", message: "Referencia de sala inválida o expirada" } };
  }
  return {
    actor: {
      meetingId: claims.meetingId,
      orgId: claims.orgId ?? null,
      actorCollaboratorId: String(claims.collaboratorId),
      participantId: extractParticipantId(claims.collaboratorId),
      via: "joinRef",
    },
  };
}

/** ¿La identidad que actúa es el host de la reunión? */
export function isMeetingHost(
  meeting: { hostCollaboratorId: number | null },
  actorCollaboratorId: string
): boolean {
  return meeting.hostCollaboratorId !== null && String(meeting.hostCollaboratorId) === actorCollaboratorId;
}

/**
 * Identidad canónica de presencia/lobby para un actor de sala.
 *  - invitado con link personal → participant:<participantId>
 *  - host (sesión o joinRef firmado) → collaborator:<id>
 *  - invitado sin link personal → collaborator:guest:<meetingId>
 * La misma clave se usa en `meeting_presence_sessions` y `meeting_lobby_entries`.
 */
export function roomPresenceIdentity(
  actor: Pick<RoomActor, "participantId" | "actorCollaboratorId">
): string {
  return actor.participantId
    ? `participant:${actor.participantId}`
    : `collaborator:${actor.actorCollaboratorId}`;
}
