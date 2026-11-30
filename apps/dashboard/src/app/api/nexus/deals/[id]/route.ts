import { NextResponse } from "next/server";
import { validateDealRoomAccess } from "@/lib/admin-auth";
import {
  getRoom,
  updateRoom,
  updateSection,
  deleteRoom,
  addSigners,
  removeSigner,
  addSection,
  convertToAgreement,
  enableNdaForRoom,
  canUserAccessDeal,
  canUserEditDeal,
  isUserCreatorOfDeal,
} from "@saasfly/nexus-deals-sdk";
import { DealKind } from "@saasfly/nexus-deals-sdk";
import { sendDealRoomAlert } from "@saasfly/nexus-deals-sdk";
import { sendDealCancelledEmail } from "@saasfly/nexus-deals-sdk";
import { isKnownPresentation } from "@/lib/nexus/presentations-catalog";
import { db } from "@saasfly/db";
import { clients } from "@saasfly/db/schema";
import { eq } from "@saasfly/db-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS: DealKind[] = ["PROPOSAL", "AGREEMENT", "CONTRACT", "AMENDMENT", "CHARTER"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await validateDealRoomAccess(request);
  if (errorResponse) return errorResponse;
  try {
    const room = await getRoom((await params).id);
    if (!room) return NextResponse.json({ error: "Room no encontrada" }, { status: 404 });

    const isSuperAdmin = session?.role === "SUPER_ADMIN";
    const userIdentifier = session?.address || session?.userId || "";
    const email = session?.email;

    if (!canUserAccessDeal(room, userIdentifier, email, isSuperAdmin)) {
      return NextResponse.json({ error: "No tienes permiso para ver este deal" }, { status: 403 });
    }

    return NextResponse.json({ room });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await validateDealRoomAccess(request);
  if (errorResponse) return errorResponse;

  const isSuperAdmin = session?.role === "SUPER_ADMIN";
  const userIdentifier = session?.address || session?.userId || "";
  const email = session?.email;
  const actor = email || userIdentifier || session?.name || "Nexus Ops";

  try {
    const room = await getRoom((await params).id);
    if (!room) return NextResponse.json({ error: "Room no encontrada" }, { status: 404 });

    if (!canUserEditDeal(room, userIdentifier, email, isSuperAdmin)) {
      return NextResponse.json({ error: "Solo el creador original o colaboradores con acceso compartido pueden editar este deal." }, { status: 403 });
    }

    const body = await request.json();
    let updated = room;

    // Estado del cliente del CRM derivado del deal.
    const CLIENT_STATUS_BY_DEAL: Record<string, "lead" | "negotiating" | "closed_won"> = {
      DRAFT: "lead",
      PUBLISHED: "lead",
      PROPOSAL_SENT: "negotiating",
      REVIEW: "negotiating",
      ACCEPTED: "negotiating",
      SIGNED: "closed_won",
      EXECUTING: "closed_won",
      EXECUTED: "closed_won",
    };

    if (body.sectionCode && typeof body.content === "string") {
      const after = await updateSection((await params).id, String(body.sectionCode), body.content, actor);
      if (!after) return NextResponse.json({ error: "Sección no encontrada" }, { status: 404 });
      updated = after;
    } else if (body.addSection === true) {
      updated = (await addSection((await params).id, actor))!;
    } else if (body.convertAgreement === true) {
      updated = (await convertToAgreement((await params).id, actor))!;
    } else if (typeof body.ndaEnabled === "boolean") {
      // NDA toggle — handled separately from generic updateRoom
      const phase: "before_proposal" | "after_proposal" =
        body.ndaPhase === "before_proposal" ? "before_proposal" : "after_proposal";
      await enableNdaForRoom((await params).id, body.ndaEnabled, phase, actor);
      updated = (await getRoom((await params).id))!;
    } else {
      const ROOM_STATUSES = new Set([
        "DRAFT", "PUBLISHED", "PROPOSAL_SENT", "REVIEW", "ACCEPTED",
        "SIGNED", "EXECUTING", "EXECUTED", "CANCELLED",
      ]);
      if (typeof body.status === "string" && !ROOM_STATUSES.has(body.status)) {
        return NextResponse.json(
          { error: "INVALID_STATUS", message: `'${body.status}' no es un estado de sala.` },
          { status: 400 },
        );
      }
      if (room.signatureRequired === false) {
        if (["SIGNED", "EXECUTING", "EXECUTED"].includes(String(body.status ?? ""))) {
          return NextResponse.json(
            { error: "READ_ONLY_CANNOT_SIGN", message: "Un documento de lectura no se firma." },
            { status: 400 },
          );
        }
        if (KINDS.includes(body.kind) && body.kind !== "PROPOSAL") {
          return NextResponse.json(
            { error: "READ_ONLY_KIND", message: "Conviértelo en acuerdo para cambiar el tipo." },
            { status: 400 },
          );
        }
        if (body.openSign === true) {
          return NextResponse.json(
            { error: "READ_ONLY_OPEN_SIGN", message: "Un documento de lectura no admite firma abierta." },
            { status: 400 },
          );
        }
      }

      const patch: Record<string, unknown> = { id: (await params).id, actor };
      if (KINDS.includes(body.kind)) patch.kind = body.kind;
      if (typeof body.counterparty === "string") patch.counterparty = body.counterparty.trim();
      if (typeof body.relation === "string") patch.relation = body.relation.trim();
      if (typeof body.company === "string") patch.company = body.company.trim();
      if (typeof body.summary === "string") patch.summary = body.summary.trim();
      if (typeof body.status === "string") patch.status = body.status;
      if (typeof body.taskRef === "string") patch.taskRef = body.taskRef.trim();
      if (typeof body.openSign === "boolean") patch.openSign = body.openSign;
      if (body.presentationId !== undefined) {
        // El deck debe existir en el catálogo soberano (fuente única de verdad).
        const rawDeck = body.presentationId === null ? null : String(body.presentationId).trim();
        if (rawDeck !== null && rawDeck !== "" && !isKnownPresentation(rawDeck)) {
          return NextResponse.json(
            { error: "presentationId no existe en el catálogo de presentaciones", code: "UNKNOWN_PRESENTATION" },
            { status: 400 }
          );
        }
        patch.presentationId = rawDeck === "" ? null : rawDeck;
      }
      const after = await updateRoom(patch as any);
      updated = after!;

      if (body.status === "CANCELLED" && body.notifyCancel) {
        const KIND_LABEL: Record<string, string> = {
          PROPOSAL: "Propuesta de Colaboración",
          AGREEMENT: "Acuerdo",
          CONTRACT: "Contrato",
          AMENDMENT: "Enmienda",
          CHARTER: "Documento Fundacional",
        };
        const label = KIND_LABEL[updated.kind] || "Documento";
        for (const s of updated.signers) {
          if (s.email && s.status !== "SIGNED") {
            await sendDealCancelledEmail({
              to: s.email,
              dealKindLabel: label,
              counterparty: updated.counterparty,
              publicId: updated.publicId,
            }).catch(e => console.error("Error sending cancel email to", s.email, e));
          }
        }
      }
    }

    if (Array.isArray(body.signers) && body.signers.length > 0) {
      updated = (await addSigners((await params).id, body.signers.map((s: any) => String(s.email ?? "")), actor))!;
    }
    if (typeof body.removeSignerId === "string") {
      updated = (await removeSigner((await params).id, body.removeSignerId, actor))!;
    }

    // Si el deal cambió de estado y tiene cliente, se refleja en el CRM.
    if (typeof body.status === "string" && room.clientId) {
      const nextClientStatus = CLIENT_STATUS_BY_DEAL[body.status];
      if (nextClientStatus) {
        try {
          await db
            .update(clients)
            .set({ status: nextClientStatus, updatedAt: new Date() })
            .where(eq(clients.id, room.clientId));
        } catch (clientError) {
          console.error("[Deals] No se pudo sincronizar el estado del cliente:", clientError);
        }
      }
    }

    return NextResponse.json({ room: updated });
  } catch (e: any) {
    console.error("❌ [Deals] patch error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, errorResponse } = await validateDealRoomAccess(request);
  if (errorResponse) return errorResponse;

  const isSuperAdmin = session?.role === "SUPER_ADMIN";
  const userIdentifier = session?.address || session?.userId || "";
  const email = session?.email;
  const actor = email || userIdentifier || session?.name || "Nexus Ops";

  try {
    const room = await getRoom((await params).id);
    if (!room) return NextResponse.json({ error: "Room no encontrada" }, { status: 404 });

    const isCreator = isUserCreatorOfDeal(room, userIdentifier, email);
    if (!isCreator && !isSuperAdmin) {
      return NextResponse.json({ error: "Solo el creador original o SuperAdmin puede eliminar esta sala." }, { status: 403 });
    }

    await deleteRoom((await params).id, actor);
    await sendDealRoomAlert({
      roomLabel: `${room.publicId} · ${room.counterparty}`,
      action: "Deal Room eliminado",
      actor,
    });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
