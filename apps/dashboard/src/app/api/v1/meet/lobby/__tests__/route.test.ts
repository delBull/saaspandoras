import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  meeting: null as any,
  actor: null as any,
  participant: null as any,
  waiting: [] as any[],
  inRoom: [] as any[],
  entryStatus: "waiting" as string,
  touched: [] as any[],
  decided: [] as any[],
  left: [] as any[],
  listWaitingCalls: 0,
}));

vi.mock("@saasfly/db-core", () => {
  const meetingTable = { __table: "meetings" };
  const participantTable = { __table: "meeting_participants" };
  return {
    db: {
      select: () => ({
        from: (table: unknown) => ({
          where: () => ({
            limit: async () =>
              table === participantTable
                ? state.participant
                  ? [state.participant]
                  : []
                : state.meeting
                  ? [state.meeting]
                  : [],
          }),
        }),
      }),
    },
    and: (...args: any[]) => args,
    eq: (...args: any[]) => args,
    meetings: meetingTable,
    meetingParticipants: participantTable,
  };
});

vi.mock("@/lib/meet/room-credentials", () => ({
  resolveRoomActor: vi.fn(async () => ({ actor: state.actor })),
  isMeetingHost: (meeting: any, actorCollaboratorId: string) =>
    meeting.hostCollaboratorId !== null && String(meeting.hostCollaboratorId) === actorCollaboratorId,
  roomPresenceIdentity: (actor: any) =>
    actor.participantId
      ? `participant:${actor.participantId}`
      : `collaborator:${actor.actorCollaboratorId}`,
}));

vi.mock("@/lib/meet/lobby", () => ({
  listWaitingLobbyEntries: vi.fn(async () => {
    state.listWaitingCalls += 1;
    return state.waiting;
  }),
  listRoomOccupants: vi.fn(async () => state.inRoom),
  getLobbyEntry: vi.fn(async () => ({
    id: "entry-1",
    displayName: "Eduardo",
    status: state.entryStatus,
    requestedAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
  })),
  touchLobbyEntry: vi.fn(async (input: any) => {
    state.touched.push(input);
    return {
      id: "entry-1",
      displayName: input.displayName ?? "Invitado",
      status: "waiting",
      requestedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
  }),
  heartbeatLobbyEntry: vi.fn(async () => ({
    id: "entry-1",
    displayName: "Eduardo",
    status: state.entryStatus,
    requestedAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
  })),
  leaveLobbyEntry: vi.fn(async (input: any) => {
    state.left.push(input);
    return true;
  }),
  decideLobbyEntry: vi.fn(async (input: any) => {
    state.decided.push(input);
    return {
      id: input.entryId,
      displayName: "Eduardo",
      status: input.decision === "admit" ? "admitted" : "denied",
      requestedAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
  }),
  lobbyDisplayNameFromIdentifier: (value: string | null | undefined) => {
    const raw = String(value ?? "").trim();
    if (!raw) return null;
    const local = (raw.includes("@") ? raw.split("@")[0] : raw) || raw;
    return local.charAt(0).toUpperCase() + local.slice(1);
  },
}));

import { GET, POST } from "../route";

const MEETING_ID = "3f4b7c1e-0000-4000-8000-000000000001";

function getRequest() {
  return new Request(
    `http://localhost/api/v1/meet/lobby?meetingId=${MEETING_ID}&ref=ref-test`,
    { method: "GET" }
  ) as any;
}

function postRequest(body: unknown) {
  return new Request("http://localhost/api/v1/meet/lobby", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as any;
}

describe("🚪 Sala de espera (/api/v1/meet/lobby)", () => {
  beforeEach(() => {
    state.meeting = {
      id: MEETING_ID,
      canonicalOrgId: "pandoras",
      hostCollaboratorId: 140,
      status: "scheduled",
    };
    state.participant = null;
    state.waiting = [];
    state.inRoom = [];
    state.entryStatus = "waiting";
    state.touched = [];
    state.decided = [];
    state.left = [];
    state.listWaitingCalls = 0;
  });

  it("LBY-01: el host recibe la lista de espera y los ocupantes de la sala", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "140", participantId: null, via: "session" };
    state.waiting = [{ id: "entry-1", displayName: "Eduardo", status: "waiting" }];
    state.inRoom = [{ identity: "participant:p1", displayName: "Eduardo", isHost: false }];

    const res = await GET(getRequest());
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.role).toBe("host");
    expect(data.waiting).toHaveLength(1);
    expect(data.inRoom).toHaveLength(1);
  });

  it("LBY-02: el invitado sólo ve su propia solicitud (no la lista del host)", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "guest", participantId: "p1", via: "joinRef" };

    const res = await GET(getRequest());
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.role).toBe("participant");
    expect(data.status).toBe("waiting");
    expect(data.waiting).toBeUndefined();
    expect(state.listWaitingCalls).toBe(0);
  });

  it("LBY-03: el host admite una solicitud en espera", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "140", participantId: null, via: "session" };

    const res = await POST(postRequest({ meetingId: MEETING_ID, ref: "ref", event: "admit", entryId: "entry-1" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.entry.status).toBe("admitted");
    expect(state.decided[0]).toMatchObject({ entryId: "entry-1", decision: "admit", decidedBy: "140" });
  });

  it("LBY-04: un invitado no puede admitir ni rechazar", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "guest", participantId: "p1", via: "joinRef" };

    const res = await POST(postRequest({ meetingId: MEETING_ID, ref: "ref", event: "admit", entryId: "entry-1" }));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("HOST_ONLY");
    expect(state.decided).toHaveLength(0);
  });

  it("LBY-05: la solicitud del invitado usa identidad participant:<id> y su nombre", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "guest", participantId: "p1", via: "joinRef" };
    state.participant = { email: "eduardo@celeste.com", identityId: "eduardo@celeste.com" };

    const res = await POST(postRequest({ meetingId: MEETING_ID, ref: "ref", event: "request" }));
    expect(res.status).toBe(200);
    expect(state.touched[0]).toMatchObject({
      meetingId: MEETING_ID,
      participantId: "p1",
      identity: "participant:p1",
      displayName: "Eduardo",
    });
  });

  it("LBY-06: el host no puede solicitar entrada a su propia sala", async () => {
    state.actor = { meetingId: MEETING_ID, orgId: "pandoras", actorCollaboratorId: "140", participantId: null, via: "session" };

    const res = await POST(postRequest({ meetingId: MEETING_ID, ref: "ref", event: "request" }));
    expect(res.status).toBe(400);
    expect(state.touched).toHaveLength(0);
  });
});
