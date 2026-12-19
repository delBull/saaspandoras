import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getNexusAuthContext } from "@saasfly/shared";
import { db } from "@saasfly/db-core";
import { meetings } from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import { isMeetingHost, resolveRoomActor } from "@/lib/meet/room-credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "ADMIN_OPERATIONS"]);
const MAX_RECORDING_BYTES = 20 * 1024 * 1024;

/**
 * `POST /api/v1/meet/recording-upload`
 *
 * Emite el token de subida directa cliente → Vercel Blob para el audio de una
 * reunión. El archivo no pasa por la función serverless (límite ~4.5 MB del
 * body, causa de que una sesión de ~50 min fallara al procesarse).
 *
 * Autoridad: el mismo `resolveRoomActor` de la sala (sesión Nexus o `ref`
 * firmado del host). Sólo el host o un admin puede subir; la ruta debe colgar
 * de `meetings/<meetingId>/` y el tipo debe ser audio.
 */
export async function POST(request: Request) {
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let payload: { meetingId?: unknown; ref?: unknown } = {};
        try {
          payload = JSON.parse(clientPayload || "{}") as typeof payload;
        } catch {
          throw new Error("clientPayload inválido.");
        }

        const meetingId = typeof payload.meetingId === "string" ? payload.meetingId : "";
        const { actor, error } = await resolveRoomActor(request.headers, payload.ref, meetingId);
        if (error || !actor) {
          throw new Error(error?.message ?? "No autorizado.");
        }

        const conditions = [
          eq(meetings.id, actor.meetingId),
          ...(actor.orgId ? [eq(meetings.canonicalOrgId, actor.orgId)] : []),
        ];
        const [meeting] = await db
          .select()
          .from(meetings)
          .where(and(...conditions))
          .limit(1);
        if (!meeting) throw new Error("Reunión no encontrada o sin acceso.");

        const sessionAuth = await getNexusAuthContext(request.headers);
        const isAdmin =
          sessionAuth.isAuthenticated && ADMIN_ROLES.has(String(sessionAuth.role ?? ""));
        if (!isMeetingHost(meeting, actor.actorCollaboratorId) && !isAdmin) {
          throw new Error("Solo el anfitrión puede subir la grabación.");
        }

        const expectedPrefix = `meetings/${actor.meetingId}/`;
        if (!pathname.startsWith(expectedPrefix) || pathname.includes("..")) {
          throw new Error("Ruta de grabación no permitida.");
        }

        return {
          allowedContentTypes: ["audio/*"],
          maximumSizeInBytes: MAX_RECORDING_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // El cliente encadena el procesamiento al terminar; aquí no se toca DB.
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo autorizar la subida.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
