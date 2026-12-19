import { describe, expect, it, vi, beforeEach } from "vitest";

let actorResult: any = null;
let meetingRow: any = null;
let sessionAuth: any = { isAuthenticated: false, role: null };
let lastTokenOptions: any = null;
const captured: { pathname?: string; payload?: string } = {};

vi.mock("@saasfly/shared", () => ({
  getNexusAuthContext: vi.fn(async () => sessionAuth),
}));

vi.mock("@saasfly/db-core", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (meetingRow ? [meetingRow] : []),
        }),
      }),
    }),
  },
  meetings: { id: "id", canonicalOrgId: "canonical_org_id" },
  and: (...args: any[]) => args,
  eq: (...args: any[]) => args,
}));

vi.mock("@/lib/meet/room-credentials", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/meet/room-credentials")>();
  return {
    ...actual,
    resolveRoomActor: vi.fn(async () => actorResult),
  };
});

vi.mock("@vercel/blob/client", () => ({
  handleUpload: vi.fn(async (options: any) => {
    lastTokenOptions = await options.onBeforeGenerateToken(captured.pathname, captured.payload);
    return { type: "blob.generate-client-token", clientToken: "client-token-test" };
  }),
}));

import { POST } from "../route";

const MEETING_ID = "3f4b7c1e-0000-4000-8000-000000000002";

function request(body: unknown) {
  return new Request("http://localhost/api/v1/meet/recording-upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/meet/recording-upload", () => {
  beforeEach(() => {
    lastTokenOptions = null;
    sessionAuth = { isAuthenticated: false, role: null };
    actorResult = {
      actor: {
        meetingId: MEETING_ID,
        orgId: "pandoras",
        actorCollaboratorId: "7",
        participantId: null,
        via: "joinRef",
      },
    };
    meetingRow = {
      id: MEETING_ID,
      canonicalOrgId: "pandoras",
      hostCollaboratorId: 7,
    };
  });

  it("UP-01: autoriza al host y restringe tipo/tamaño/ruta de la grabación", async () => {
    captured.pathname = `meetings/${MEETING_ID}/reunion.webm`;
    captured.payload = JSON.stringify({ meetingId: MEETING_ID, ref: "signed-ref" });

    const res = await POST(request({ type: "blob.generate-client-token" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: "blob.generate-client-token", clientToken: "client-token-test" });
    expect(lastTokenOptions).toMatchObject({
      allowedContentTypes: ["audio/*"],
      maximumSizeInBytes: 20 * 1024 * 1024,
      addRandomSuffix: true,
    });
  });

  it("UP-02: un participante no puede subir la grabación", async () => {
    actorResult = {
      actor: {
        meetingId: MEETING_ID,
        orgId: "pandoras",
        actorCollaboratorId: "99",
        participantId: "p1",
        via: "joinRef",
      },
    };
    captured.pathname = `meetings/${MEETING_ID}/reunion.webm`;
    captured.payload = JSON.stringify({ meetingId: MEETING_ID, ref: "signed-ref" });

    const res = await POST(request({ type: "blob.generate-client-token" }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Solo el anfitrión");
  });

  it("UP-03: no permite rutas fuera de la carpeta de la reunión", async () => {
    captured.pathname = "meetings/otra-reunion/reunion.webm";
    captured.payload = JSON.stringify({ meetingId: MEETING_ID, ref: "signed-ref" });

    const res = await POST(request({ type: "blob.generate-client-token" }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Ruta de grabación no permitida");
  });
});
