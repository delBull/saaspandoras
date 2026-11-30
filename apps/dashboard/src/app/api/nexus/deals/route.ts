import { NextResponse } from "next/server";
import { validateDealRoomAccess } from "@/lib/admin-auth";
import { listRoomsForUser, createRoom } from "@saasfly/nexus-deals-sdk";
import { DealKind } from "@saasfly/nexus-deals-sdk";
import { sendDealRoomAlert } from "@saasfly/nexus-deals-sdk";
import { db } from "@saasfly/db";
import { clients, nexusNdaAcceptances } from "@saasfly/db/schema";
import { inArray } from "@saasfly/db-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS: DealKind[] = ["PROPOSAL", "AGREEMENT", "CONTRACT", "AMENDMENT", "CHARTER"];

export async function GET(request: Request) {
  const { session, errorResponse } = await validateDealRoomAccess(request);
  if (errorResponse) return errorResponse;
  try {
    const url = new URL(request.url);
    const scopeParam = url.searchParams.get("scope");
    const isSuperAdmin = session?.role === "SUPER_ADMIN";

    // Let the frontend tab decide the scope
    const scope = (scopeParam === "all" || scopeParam === "shared") ? scopeParam : "mine";

    // Normalize wallet to lowercase for consistent matching with created_by
    const rawAddress = session?.address || session?.userId || "";
    const userIdentifier = rawAddress.toLowerCase();
    const email = session?.email?.toLowerCase();

    const rooms = await listRoomsForUser({
      userIdentifier,
      email,
      isSuperAdmin,
      scope,
    });

    // Cliente del CRM (si el deal está vinculado).
    const clientIds = Array.from(
      new Set(rooms.map((room: any) => room?.clientId).filter((value: any) => typeof value === "string"))
    ) as string[];

    let roomsWithClient = rooms as any[];
    if (clientIds.length > 0) {
      const clientRows = await db
        .select({ id: clients.id, name: clients.name, status: clients.status, email: clients.email })
        .from(clients)
        .where(inArray(clients.id, clientIds));
      const byId = new Map(clientRows.map((row) => [row.id, row]));
      roomsWithClient = rooms.map((room: any) => ({
        ...room,
        client: room?.clientId ? byId.get(room.clientId) ?? null : null,
      }));
    }

    // NDA por acceso: el NDA es global (correo + versión). Para un pitch, esta es
    // la diferencia entre "le mandé el enlace" y "ya puede leer".
    const versions = Array.from(
      new Set(rooms.map((room: any) => room?.ndaVersion).filter((v: any) => typeof v === "string")),
    ) as string[];
    let ndaKeys = new Set<string>();
    if (versions.length > 0) {
      const acceptances = await db
        .select({ email: nexusNdaAcceptances.email, ndaVersion: nexusNdaAcceptances.ndaVersion })
        .from(nexusNdaAcceptances)
        .where(inArray(nexusNdaAcceptances.ndaVersion, versions));
      ndaKeys = new Set(acceptances.map((row) => `${row.ndaVersion}:${String(row.email).toLowerCase()}`));
    }
    roomsWithClient = roomsWithClient.map((room: any) => ({
      ...room,
      signers: (room.signers ?? []).map((signer: any) => ({
        ...signer,
        ndaSigned: ndaKeys.has(`${room.ndaVersion}:${String(signer.email).toLowerCase()}`),
      })),
    }));

    return NextResponse.json({
      rooms: roomsWithClient,
      meta: {
        scope,
        isSuperAdmin,
        userIdentifier,
        email: email || null,
        total: rooms.length,
      }
    });
  } catch (e: any) {
    console.error("❌ [Deals] list error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await validateDealRoomAccess(request);
  if (errorResponse) return errorResponse;
  const actor = session?.email || session?.address || session?.name || "Nexus Ops";

  try {
    const body = await request.json();
    const kind: DealKind = KINDS.includes(body.kind) ? body.kind : "PROPOSAL";
    const counterparty = String(body.counterparty ?? "").trim();
    if (!counterparty) {
      return NextResponse.json({ error: "counterparty es requerida" }, { status: 400 });
    }

    /**
     * Dos flujos, una sola regla: un contrato se firma; un pitch se lee.
     * `signatureRequired: false` (documento de lectura) sólo se admite en
     * PROPOSAL, y nunca con firma abierta. Se rechaza aquí, con mensaje claro,
     * en vez de crear una sala incoherente y descubrirlo al compartirla.
     */
    const signatureRequired = body.signatureRequired !== false;
    if (!signatureRequired && kind !== "PROPOSAL") {
      return NextResponse.json(
        { error: "SIGNATURE_REQUIRED_KIND", message: "Sólo una PROPOSAL puede ser documento de lectura." },
        { status: 400 },
      );
    }
    if (!signatureRequired && body.openSign === true) {
      return NextResponse.json(
        { error: "OPEN_SIGN_NEEDS_SIGNATURE", message: "La firma abierta exige un documento firmable." },
        { status: 400 },
      );
    }

    const room = await createRoom({
      title: String(body.title ?? "").trim() || undefined,
      kind,
      counterparty,
      relation: String(body.relation ?? "").trim() || undefined,
      company: String(body.company ?? "").trim() || undefined,
      summary: String(body.summary ?? "").trim() || undefined,
      note: String(body.note ?? "").trim() || undefined,
      taskRef: String(body.taskRef ?? "").trim() || undefined,
      // POF es por deal: sólo se activa cuando el tratO lo requiere.
      pofEnabled: body.pofEnabled === true,
      signatureRequired,
      // Confidencialidad por defecto: si el cliente no dice nada, se exige NDA.
      ndaEnabled: body.ndaEnabled !== false,
      ndaVersion:
        typeof body.ndaVersion === "string" && body.ndaVersion.trim()
          ? body.ndaVersion.trim()
          : "v2.2",
      signers: Array.isArray(body.signers)
        ? body.signers.map((s: any) => ({ email: String(s.email ?? "") }))
        : undefined,
      actor,
    });

    await sendDealRoomAlert({
      roomLabel: `${room!.publicId} · ${room!.counterparty}`,
      action: "Deal Room creado",
      actor,
      detail: `${kind} · link público auto-generado: ${room!.publicId}`,
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (e: any) {
    console.error("❌ [Deals] create error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
