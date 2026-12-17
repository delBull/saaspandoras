import { db } from "@saasfly/db-core";
import {
  meetingLobbyEntries,
  meetingParticipants,
  meetingPresenceSessions,
  sql,
} from "@saasfly/db-core";
import { and, asc, eq, gte, inArray, isNull } from "@saasfly/db-core";

/**
 * 🚪 Sala de espera de Sovereign Meet (fuente de verdad: DB).
 *
 * El invitado que abre su enlace personal espera en el portal. Este módulo
 * registra su solicitud, atiende el heartbeat y devuelve al host la lista de
 * personas esperando + quiénes están ya dentro de la sala (presencia fresca).
 *
 * El esquema lo crean tanto la migración `drizzle/0144_meeting_lobby_entries.sql`
 * como `ensureMeetingLobbySchema()` con las MISMAS definiciones. `create table if
 * not exists` no reconcilia columnas: si cambias una, cambia la otra.
 */

export type LobbyEntryStatus = "waiting" | "admitted" | "denied" | "left";

export interface LobbyEntryView {
  id: string;
  displayName: string;
  status: LobbyEntryStatus;
  requestedAt: string;
  lastSeenAt: string;
}

export interface RoomOccupantView {
  identity: string;
  displayName: string;
  isHost: boolean;
  joinedAt: string;
}

export const LOBBY_WAITING_FRESH_MS = 2 * 60 * 1000;
export const ROOM_PRESENCE_FRESH_MS = 90 * 1000;

const SCHEMA_STATEMENTS = [
  `create table if not exists meeting_lobby_entries (
     id             uuid primary key default gen_random_uuid(),
     meeting_id     text not null references meetings(id) on delete cascade,
     participant_id text,
     identity       text not null,
     display_name   text,
     status         varchar(16) not null default 'waiting'
                    check (status in ('waiting','admitted','denied','left')),
     requested_at   timestamptz not null default now(),
     last_seen_at   timestamptz not null default now(),
     decided_at     timestamptz,
     decided_by     text
   )`,
  `create unique index if not exists meeting_lobby_entries_meeting_identity_idx
     on meeting_lobby_entries (meeting_id, identity)`,
  `create index if not exists meeting_lobby_entries_meeting_status_idx
     on meeting_lobby_entries (meeting_id, status, requested_at)`,
];

let ready: Promise<void> | null = null;

/** Crea el esquema aditivo una vez por proceso. Idempotente. */
export async function ensureMeetingLobbySchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const statement of SCHEMA_STATEMENTS) {
        await db.execute(sql.raw(statement));
      }
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

/** "eduardo.garza@x.com" → "Eduardo" (para mostrar en la sala de espera). */
export function lobbyDisplayNameFromIdentifier(value: string | null | undefined): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const local = (raw.includes("@") ? raw.split("@")[0] : raw) || raw;
  const token = local.split(/[._+-]/)[0] || local;
  const cleaned = token.replace(/\d+/g, "");
  if (!cleaned) return local.slice(0, 40) || null;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function toEntryView(row: {
  id: string;
  displayName: string | null;
  status: string;
  requestedAt: Date | string;
  lastSeenAt: Date | string;
}): LobbyEntryView {
  const status: LobbyEntryStatus =
    row.status === "admitted" || row.status === "denied" || row.status === "left"
      ? row.status
      : "waiting";
  return {
    id: row.id,
    displayName: row.displayName?.trim() || "Invitado",
    status,
    requestedAt: toIso(row.requestedAt),
    lastSeenAt: toIso(row.lastSeenAt),
  };
}

export async function touchLobbyEntry(input: {
  meetingId: string;
  participantId: string | null;
  identity: string;
  displayName: string | null;
}): Promise<LobbyEntryView> {
  await ensureMeetingLobbySchema();
  const now = new Date();
  const [row] = await db
    .insert(meetingLobbyEntries)
    .values({
      meetingId: input.meetingId,
      participantId: input.participantId,
      identity: input.identity,
      displayName: input.displayName,
      status: "waiting",
      requestedAt: now,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: [meetingLobbyEntries.meetingId, meetingLobbyEntries.identity],
      set: {
        participantId: sql`coalesce(excluded.participant_id, ${meetingLobbyEntries.participantId})`,
        displayName: sql`coalesce(excluded.display_name, ${meetingLobbyEntries.displayName})`,
        lastSeenAt: now,
        // Si el invitado volvió tras salir, vuelve a la cola. admitted/denied se
        // conservan para que un reload no lo devuelva a "waiting" sin querer.
        status: sql`case when ${meetingLobbyEntries.status} = 'left' then 'waiting' else ${meetingLobbyEntries.status} end`,
        requestedAt: sql`case when ${meetingLobbyEntries.status} = 'left' then now() else ${meetingLobbyEntries.requestedAt} end`,
        decidedAt: sql`case when ${meetingLobbyEntries.status} = 'left' then null else ${meetingLobbyEntries.decidedAt} end`,
        decidedBy: sql`case when ${meetingLobbyEntries.status} = 'left' then null else ${meetingLobbyEntries.decidedBy} end`,
      },
    })
    .returning({
      id: meetingLobbyEntries.id,
      displayName: meetingLobbyEntries.displayName,
      status: meetingLobbyEntries.status,
      requestedAt: meetingLobbyEntries.requestedAt,
      lastSeenAt: meetingLobbyEntries.lastSeenAt,
    });
  if (!row) throw new Error("No se pudo registrar la solicitud de sala de espera");
  return toEntryView(row);
}

/**
 * Late una solicitud existente sin recrearla. Si el invitado ya salió (status
 * `left`), un heartbeat tardío no lo devuelve a la cola del host.
 */
export async function heartbeatLobbyEntry(input: {
  meetingId: string;
  identity: string;
}): Promise<LobbyEntryView | null> {
  await ensureMeetingLobbySchema();
  const now = new Date();
  const [row] = await db
    .update(meetingLobbyEntries)
    .set({ lastSeenAt: now })
    .where(
      and(
        eq(meetingLobbyEntries.meetingId, input.meetingId),
        eq(meetingLobbyEntries.identity, input.identity),
        inArray(meetingLobbyEntries.status, ["waiting", "admitted"])
      )
    )
    .returning({
      id: meetingLobbyEntries.id,
      displayName: meetingLobbyEntries.displayName,
      status: meetingLobbyEntries.status,
      requestedAt: meetingLobbyEntries.requestedAt,
      lastSeenAt: meetingLobbyEntries.lastSeenAt,
    });
  return row ? toEntryView(row) : null;
}

export async function leaveLobbyEntry(input: {
  meetingId: string;
  identity: string;
}): Promise<boolean> {
  await ensureMeetingLobbySchema();
  const rows = await db
    .update(meetingLobbyEntries)
    .set({ status: "left", lastSeenAt: new Date() })
    .where(
      and(
        eq(meetingLobbyEntries.meetingId, input.meetingId),
        eq(meetingLobbyEntries.identity, input.identity),
        inArray(meetingLobbyEntries.status, ["waiting", "admitted"])
      )
    )
    .returning({ id: meetingLobbyEntries.id });
  return rows.length > 0;
}

export async function getLobbyEntry(input: {
  meetingId: string;
  identity: string;
}): Promise<LobbyEntryView | null> {
  await ensureMeetingLobbySchema();
  const [row] = await db
    .select({
      id: meetingLobbyEntries.id,
      displayName: meetingLobbyEntries.displayName,
      status: meetingLobbyEntries.status,
      requestedAt: meetingLobbyEntries.requestedAt,
      lastSeenAt: meetingLobbyEntries.lastSeenAt,
    })
    .from(meetingLobbyEntries)
    .where(
      and(
        eq(meetingLobbyEntries.meetingId, input.meetingId),
        eq(meetingLobbyEntries.identity, input.identity)
      )
    )
    .limit(1);
  return row ? toEntryView(row) : null;
}

export async function listWaitingLobbyEntries(
  meetingId: string,
  now: Date = new Date()
): Promise<LobbyEntryView[]> {
  await ensureMeetingLobbySchema();
  const rows = await db
    .select({
      id: meetingLobbyEntries.id,
      displayName: meetingLobbyEntries.displayName,
      status: meetingLobbyEntries.status,
      requestedAt: meetingLobbyEntries.requestedAt,
      lastSeenAt: meetingLobbyEntries.lastSeenAt,
    })
    .from(meetingLobbyEntries)
    .where(
      and(
        eq(meetingLobbyEntries.meetingId, meetingId),
        eq(meetingLobbyEntries.status, "waiting"),
        gte(meetingLobbyEntries.lastSeenAt, new Date(now.getTime() - LOBBY_WAITING_FRESH_MS))
      )
    )
    .orderBy(asc(meetingLobbyEntries.requestedAt));
  return rows.map(toEntryView);
}

export async function decideLobbyEntry(input: {
  meetingId: string;
  entryId: string;
  decision: "admit" | "deny";
  decidedBy: string;
}): Promise<LobbyEntryView | null> {
  await ensureMeetingLobbySchema();
  const now = new Date();
  const [row] = await db
    .update(meetingLobbyEntries)
    .set({
      status: input.decision === "admit" ? "admitted" : "denied",
      decidedAt: now,
      decidedBy: input.decidedBy,
      lastSeenAt: now,
    })
    .where(
      and(
        eq(meetingLobbyEntries.id, input.entryId),
        eq(meetingLobbyEntries.meetingId, input.meetingId),
        eq(meetingLobbyEntries.status, "waiting")
      )
    )
    .returning({
      id: meetingLobbyEntries.id,
      displayName: meetingLobbyEntries.displayName,
      status: meetingLobbyEntries.status,
      requestedAt: meetingLobbyEntries.requestedAt,
      lastSeenAt: meetingLobbyEntries.lastSeenAt,
    });
  return row ? toEntryView(row) : null;
}

export async function listRoomOccupants(
  meetingId: string,
  hostCollaboratorId: number | null,
  now: Date = new Date()
): Promise<RoomOccupantView[]> {
  const rows = await db
    .select({
      identity: meetingPresenceSessions.identity,
      joinedAt: meetingPresenceSessions.joinedAt,
      participantEmail: meetingParticipants.email,
      participantIdentity: meetingParticipants.identityId,
    })
    .from(meetingPresenceSessions)
    .leftJoin(
      meetingParticipants,
      eq(meetingPresenceSessions.participantId, meetingParticipants.id)
    )
    .where(
      and(
        eq(meetingPresenceSessions.meetingId, meetingId),
        isNull(meetingPresenceSessions.leftAt),
        gte(
          meetingPresenceSessions.lastSeenAt,
          new Date(now.getTime() - ROOM_PRESENCE_FRESH_MS)
        )
      )
    )
    .orderBy(asc(meetingPresenceSessions.joinedAt));

  const hostIdentity = hostCollaboratorId !== null ? `collaborator:${hostCollaboratorId}` : null;
  return rows.map((row) => {
    const isHost = hostIdentity !== null && row.identity === hostIdentity;
    const label = row.participantEmail ?? row.participantIdentity ?? null;
    const displayName = isHost
      ? "Anfitrión"
      : lobbyDisplayNameFromIdentifier(label) ?? "Invitado";
    return {
      identity: row.identity,
      displayName,
      isHost,
      joinedAt: toIso(row.joinedAt),
    };
  });
}
