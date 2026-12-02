/**
 * 🏛️ Nexus Deal Rooms — B2B Legal & Deal Execution Repository
 * @roadmap DOCUMENTACIÓN/Hermes/ROADMAP_SOVEREIGN_STORAGE.md (Phase A.2: Sovereign IPFS Legal Vault Anchoring)
 */
import { db } from "@saasfly/db-core";
import {
  nexusDealRooms,
  nexusDealSections,
  nexusDealAuditEvents,
  nexusDealSigners,
  nexusNdaAcceptances,
} from "@saasfly/db-core";
import { eq, and, or, desc, ne, isNull } from "@saasfly/db-core";
import type { SignerInput, DealKind } from "./types";
import { newRoomId, generatePublicId, defaultSections } from "./types";
import { sendDealRoomActionRequiredAlert, sendDealRoomChainedReleaseAlert, sendSignatureAlert } from "./discord";
import { sendDealMagicLink } from "./email";
import { generateDealToken } from "./tokens";
import { KIND_LABEL } from "./types";

export interface CreateRoomInput {
  /** Activa la prueba de fondos para este deal (se decide al crearlo). */
  pofEnabled?: boolean;
  title?: string;
  kind: DealKind;
  counterparty: string;
  relation?: string;
  company?: string;
  summary?: string;
  note?: string;
  signers?: SignerInput[];
  taskRef?: string;
  openSign?: boolean;
  /** NDA obligatorio antes de ver el contenido. Default: false (comportamiento previo). */
  ndaEnabled?: boolean;
  /** Versión del NDA. Default: la de la base (v1.0). La ronda usa v2.2. */
  ndaVersion?: string;
  /** `false` para documentos de lectura (pitch, memorándum). Default: true. */
  signatureRequired?: boolean;
  actor?: string;
}

export async function listRooms() {
  return db.query.nexusDealRooms.findMany({
    // Las salas archivadas (demo, pruebas, deals cerrados) no se listan en la
    // consola: siguen en la base para auditoría, pero fuera del trabajo diario.
    where: isNull(nexusDealRooms.archivedAt),
    orderBy: [desc(nexusDealRooms.updatedAt)],
    with: {
      sections: { orderBy: (s, { asc }) => [asc(s.code)] },
      audit: { orderBy: (a, { desc }) => [desc(a.at)] },
      signers: true,
    },
  });
}

export interface ListRoomsForUserOptions {
  userIdentifier: string; // address, email or collaboratorId
  email?: string;
  isSuperAdmin?: boolean;
  scope?: "mine" | "shared" | "all";
}

export function resolveRoomCreator(room: { createdBy?: string | null; audit?: Array<{ action: string; actor: string }> }): string {
  if (room.createdBy) return room.createdBy;
  const createEvent = room.audit?.find(a => a.action === "Room created" || a.action === "ROOM_CREATED");
  return createEvent ? createEvent.actor : "Nexus Ops";
}

export function isUserCreatorOfDeal(room: any, userIdentifier: string, email?: string): boolean {
  const creator = resolveRoomCreator(room).toLowerCase().trim();
  const ident = (userIdentifier || "").toLowerCase().trim();
  const em = (email || "").toLowerCase().trim();
  
  // 🛡️ SECURITY GUARD: Prevent generic actor collisions ("Nexus Ops") from granting global access
  if (creator === "nexus ops" || creator === "") return false;
  if (ident === "nexus ops" && em === "") return false;

  return (ident !== "" && creator === ident) || (em !== "" && creator === em);
}

export function isDealSharedWithUser(room: any, userIdentifier: string, email?: string): boolean {
  if (!Array.isArray(room.sharedWith) || room.sharedWith.length === 0) return false;
  const ident = (userIdentifier || "").toLowerCase().trim();
  const em = (email || "").toLowerCase().trim();
  return room.sharedWith.some((s: any) => {
    const sEmail = (s?.email || "").toLowerCase().trim();
    return (ident !== "" && sEmail === ident) || (em !== "" && sEmail === em);
  });
}

export function canUserAccessDeal(room: any, userIdentifier: string, email?: string, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return isUserCreatorOfDeal(room, userIdentifier, email) || isDealSharedWithUser(room, userIdentifier, email);
}

export function canUserEditDeal(room: any, userIdentifier: string, email?: string, isSuperAdmin = false): boolean {
  if (isSuperAdmin) return true;
  return isUserCreatorOfDeal(room, userIdentifier, email) || isDealSharedWithUser(room, userIdentifier, email);
}

export async function listRoomsForUser(options: ListRoomsForUserOptions) {
  const all = await listRooms();
  const { userIdentifier, email, isSuperAdmin = false, scope = "mine" } = options;

  return all
    .map(room => {
      const isMine = isUserCreatorOfDeal(room, userIdentifier, email);
      const isShared = isDealSharedWithUser(room, userIdentifier, email);
      const creator = resolveRoomCreator(room);
      return {
        ...room,
        isMine,
        isShared,
        creatorDisplay: creator,
      };
    })
    .filter(room => {
      if (isSuperAdmin && scope === "all") return true;
      if (scope === "shared") return room.isShared && !room.isMine;
      // Default 'mine': Deals created by the user + deals shared with the user
      return room.isMine || room.isShared;
    });
}

export async function getRoom(id: string) {
  return db.query.nexusDealRooms.findFirst({
    where: eq(nexusDealRooms.id, id),
    with: {
      sections: { orderBy: (s, { asc }) => [asc(s.code)] },
      audit: { orderBy: (a, { desc }) => [desc(a.at)] },
      signers: true,
    },
  });
}

export async function getRoomByPublicId(publicId: string) {
  return db.query.nexusDealRooms.findFirst({
    where: eq(nexusDealRooms.publicId, publicId),
    with: {
      sections: { orderBy: (s, { asc }) => [asc(s.code)] },
      audit: { orderBy: (a, { desc }) => [desc(a.at)] },
      signers: true,
    },
  });
}

export async function createRoom(input: CreateRoomInput) {
  /**
   * Un contrato se firma; un pitch se lee. Mezclar ambos produce salas que
   * nadie firma o documentos que alguien "acepta" sin ser un acuerdo.
   */
  const signatureRequired = input.signatureRequired !== false;
  if (!signatureRequired && input.kind !== "PROPOSAL") {
    throw new Error("SIGNATURE_REQUIRED_KIND: sólo una PROPOSAL puede ser documento de lectura.");
  }
  if (!signatureRequired && input.openSign) {
    throw new Error("OPEN_SIGN_NEEDS_SIGNATURE: la firma abierta exige un documento firmable.");
  }

  const id = newRoomId();
  const publicId = generatePublicId();
  const actor = input.actor ?? "Nexus Ops";
  const now = new Date();

  await db
    .insert(nexusDealRooms)
    .values({
      id,
      publicId,
      title: input.title ?? "Acuerdo de Colaboración",
      kind: input.kind,
      counterparty: input.counterparty,
      relation: input.relation ?? "Strategic Partner",
      company: input.company ?? "MXHUB ECOSISTEMA BLOCKCHAIN S.A. DE C.V.",
      status: "DRAFT",
      ndaEnabled: input.ndaEnabled ?? false,
      ...(input.ndaVersion ? { ndaVersion: input.ndaVersion } : {}),
      signatureRequired,
      summary: input.summary ?? null,
      autoShare: true,
      openSign: input.openSign ?? false,
      pofEnabled: input.pofEnabled ?? false,
      taskRef: input.taskRef ?? null,
      createdBy: actor,
      sharedWith: [],
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  const sections = defaultSections(input.kind, input.note);
  if (sections.length > 0) {
    await db.insert(nexusDealSections).values(
      sections.map((s) => ({
        roomId: id,
        code: s.code,
        title: s.title,
        subtitle: s.subtitle,
        content: s.content,
      }))
    );
  }

  if (input.signers && input.signers.length > 0) {
    await db.insert(nexusDealSigners).values(
      input.signers.map((s) => ({ roomId: id, email: s.email.toLowerCase() }))
    );
  }

  await db.insert(nexusDealAuditEvents).values({
    roomId: id,
    actor,
    action: "Room created",
    detail: `Deal Room ${publicId} abierto para ${input.counterparty} (${input.kind})${
      input.taskRef ? ` · vinculado a tarea ${input.taskRef}` : ""
    }`,
    at: now,
  });

  return getRoom(id);
}

export async function updateRoom(input: {
  id: string;
  title?: string;
  kind?: DealKind;
  counterparty?: string;
  relation?: string;
  company?: string;
  summary?: string;
  status?: string;
  taskRef?: string;
  openSign?: boolean;
  /** Deck del catálogo soberano de presentaciones (null lo desvincula) */
  presentationId?: string | null;
  actor?: string;
}) {
  const { id, actor = "Nexus Ops", ...fields } = input;

  /**
   * Invariantes del ciclo de vida. Un documento de lectura no se firma y no se
   * convierte en contrato por PATCH; para eso está "convertir en acuerdo", que
   * devuelve la sala al flujo firmable.
   */
  const ROOM_STATUSES = new Set([
    "DRAFT", "PUBLISHED", "PROPOSAL_SENT", "REVIEW", "ACCEPTED",
    "SIGNED", "EXECUTING", "EXECUTED", "CANCELLED",
  ]);
  if (fields.status !== undefined && !ROOM_STATUSES.has(String(fields.status))) {
    throw new Error(`INVALID_STATUS: '${fields.status}' no es un estado de sala.`);
  }

  const [current] = await db
    .select({ signatureRequired: nexusDealRooms.signatureRequired })
    .from(nexusDealRooms)
    .where(eq(nexusDealRooms.id, id))
    .limit(1);
  if (!current) return null;
  if (current.signatureRequired === false) {
    if (["SIGNED", "EXECUTING", "EXECUTED"].includes(String(fields.status ?? ""))) {
      throw new Error("READ_ONLY_CANNOT_SIGN: un documento de lectura no se firma.");
    }
    if (fields.kind !== undefined && fields.kind !== "PROPOSAL") {
      throw new Error("READ_ONLY_KIND: conviértelo en acuerdo para cambiar el tipo.");
    }
    if (fields.openSign === true) {
      throw new Error("READ_ONLY_OPEN_SIGN: un documento de lectura no admite firma abierta.");
    }
  }

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (fields.title !== undefined) patch.title = fields.title;
  if (fields.kind !== undefined) patch.kind = fields.kind;
  if (fields.counterparty !== undefined) patch.counterparty = fields.counterparty;
  if (fields.relation !== undefined) patch.relation = fields.relation;
  if (fields.company !== undefined) patch.company = fields.company;
  if (fields.summary !== undefined) patch.summary = fields.summary;
  if (fields.status !== undefined) patch.status = fields.status;
  if (fields.taskRef !== undefined) patch.taskRef = fields.taskRef === "" ? null : fields.taskRef;
  if (fields.openSign !== undefined) patch.openSign = fields.openSign;
  if (fields.presentationId !== undefined) {
    patch.presentationId = fields.presentationId === "" ? null : fields.presentationId;
  }

  if (fields.status === "EXECUTED" && !patch.enteredIntoForceAt) {
    patch.enteredIntoForceAt = new Date();
  }

  await db.update(nexusDealRooms).set(patch).where(eq(nexusDealRooms.id, id));
  await appendAudit(id, actor, "Room updated", JSON.stringify(fields).slice(0, 300));
  return getRoom(id);
}

// Ciclo de vida: cuando una propuesta pasa a acuerdo legítimo (SIGNED) se registra
// la fecha de entrada en vigor (15.15 del Charter: "entrará en vigor a partir de su
// firma por todas las partes"). Al marcar EXECUTING inicia la fase de ejecución.
export async function setRoomLifecycle(
  id: string,
  status: "SIGNED" | "EXECUTING" | "EXECUTED",
  actor: string,
  detail?: string
) {
  const now = new Date();
  const patch: Record<string, unknown> = { status, updatedAt: now };
  if (status === "SIGNED" || status === "EXECUTED") {
    patch.enteredIntoForceAt = now;
  }
  await db.update(nexusDealRooms).set(patch).where(eq(nexusDealRooms.id, id));
  await appendAudit(id, actor, status === "EXECUTED" ? "Executed" : status, detail ?? `Transición de ciclo de vida a ${status}`);
  return getRoom(id);
}

export async function updateSection(roomId: string, code: string, content: string, actor: string) {
  const [section] = await db
    .select({ id: nexusDealSections.id, title: nexusDealSections.title })
    .from(nexusDealSections)
    .where(and(eq(nexusDealSections.roomId, roomId), eq(nexusDealSections.code, code)))
    .limit(1);
  if (!section) return null;

  await db.update(nexusDealSections).set({ content }).where(eq(nexusDealSections.id, section.id));
  await db.update(nexusDealRooms).set({ updatedAt: new Date() }).where(eq(nexusDealRooms.id, roomId));
  await appendAudit(roomId, actor, "Section updated", `Sección ${code} (${section.title}) actualizada`);
  return getRoom(roomId);
}

export async function appendAudit(
  roomId: string,
  actor: string,
  action: string,
  detail?: string
) {
  await db.insert(nexusDealAuditEvents).values({
    roomId,
    actor,
    action,
    detail: detail ?? null,
    at: new Date(),
  });
}

export async function addSigners(roomId: string, emails: string[], actor: string) {
  const clean = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"))));
  if (clean.length === 0) return getRoom(roomId);

  for (const email of clean) {
    const existing = await db
      .select({ id: nexusDealSigners.id })
      .from(nexusDealSigners)
      .where(and(eq(nexusDealSigners.roomId, roomId), eq(nexusDealSigners.email, email)))
      .limit(1);
    if (!existing[0]) {
      await db.insert(nexusDealSigners).values({ roomId, email, status: "PENDING" });
    }
  }
  await appendAudit(roomId, actor, "Signers added", clean.join(", "));

  // El room se adapta al nuevo conjunto de firmantes: si estaba SIGNED y ahora
  // hay alguien pendiente, vuelve a ACCEPTED hasta que todos firmen.
  await syncRoomSignStatus(roomId);
  return getRoom(roomId);
}

export async function removeSigner(roomId: string, signerId: string, actor: string) {
  await db.delete(nexusDealSigners).where(eq(nexusDealSigners.id, signerId));
  await appendAudit(roomId, actor, "Signer removed", signerId);

  // Si al quitar un pendiente todos los restantes ya firmaron → SIGNED.
  await syncRoomSignStatus(roomId);
  return getRoom(roomId);
}

// Recalcula el estado del room según el conjunto actual de firmantes.
// - Todos firmaron → SIGNED (entrada en vigor; se preserva enteredIntoForceAt previo si existía).
// - Falta alguno por firmar y el room estaba SIGNED → vuelve a ACCEPTED
//   y se limpia la entrada en vigor para que el nuevo firmante pueda firmar.
// La acción se registra como "AutoSigned" (evento del sistema, no de una persona).
async function syncRoomSignStatus(roomId: string) {
  const signers = await db
    .select({ status: nexusDealSigners.status, email: nexusDealSigners.email })
    .from(nexusDealSigners)
    .where(eq(nexusDealSigners.roomId, roomId));

  const [room] = await db
    .select({ 
      publicId: nexusDealRooms.publicId,
      counterparty: nexusDealRooms.counterparty,
      status: nexusDealRooms.status,
      signatureRequired: nexusDealRooms.signatureRequired,
      enteredIntoForceAt: nexusDealRooms.enteredIntoForceAt,
      nextRoomId: nexusDealRooms.nextRoomId
    })
    .from(nexusDealRooms)
    .where(eq(nexusDealRooms.id, roomId))
    .limit(1);
  if (!room) return;

  // Un documento de lectura no se "firma": su ciclo no termina en SIGNED.
  if (room.signatureRequired === false) return;

  const allSigned = signers.length > 0 && signers.every((s) => s.status === "SIGNED");
  const now = new Date();

  if (allSigned && room.status !== "SIGNED") {
    await db
      .update(nexusDealRooms)
      .set({ status: "SIGNED", enteredIntoForceAt: room.enteredIntoForceAt ?? now, updatedAt: now })
      .where(eq(nexusDealRooms.id, roomId));
    await appendAudit(
      roomId,
      "Nexus Ops",
      "AutoSigned",
      "Todos los signers firmaron · estado SIGNED · acuerdo legítimo en vigor"
    );

    // --- DEAL ROOM CHAINING LOGIC ---
    if (room.nextRoomId) {
      const nextRoom = await getRoom(room.nextRoomId);
      if (nextRoom) {
        // Transferir firmantes si no existen en el siguiente room
        const existingNextSigners = new Set(nextRoom.signers.map(s => s.email));
        const newSigners = signers.filter(s => !existingNextSigners.has(s.email));
        if (newSigners.length > 0) {
          await db.insert(nexusDealSigners).values(
            newSigners.map(s => ({ roomId: nextRoom.id, email: s.email, status: "PENDING" as const }))
          );
        }

        // Actualizar el estado del siguiente room para liberarlo
        await db
          .update(nexusDealRooms)
          .set({ status: "PROPOSAL_SENT", updatedAt: now })
          .where(eq(nexusDealRooms.id, nextRoom.id));
        
        await appendAudit(nextRoom.id, "Nexus Ops", "Document Released", `Liberado automáticamente tras la firma del documento previo (${room.publicId})`);

        // Enviar correos a todos los firmantes
        const allNextSigners = [...existingNextSigners, ...newSigners.map(s => s.email)];
        for (const email of allNextSigners) {
           const token = generateDealToken(nextRoom.id, nextRoom.publicId, email);
           const magicUrl = `https://dash.pandoras.finance/deal/${nextRoom.publicId}?token=${encodeURIComponent(token)}`;
           
           await sendDealMagicLink({
              to: email,
              dealKindLabel: KIND_LABEL[nextRoom.kind] ?? nextRoom.kind,
              counterparty: nextRoom.counterparty,
              publicUrl: magicUrl,
           });
           
           // Si el usuario era un "nuevo firmante" en este documento, se marca como magic link enviado
           if (newSigners.some(s => s.email === email)) {
               await markMagicSent(nextRoom.id, email);
           }
        }

        // Alerta de Discord
        await sendDealRoomChainedReleaseAlert({
          roomLabel: nextRoom.publicId,
          previousRoomLabel: room.publicId,
        });
      }
    } else {
      // Si no hay siguiente documento, notificar alerta de acción requerida
      await sendDealRoomActionRequiredAlert({ roomLabel: `${room.publicId} · ${room.counterparty}` });
    }
  } else if (!allSigned && room.status === "SIGNED") {
    await db
      .update(nexusDealRooms)
      .set({ status: "ACCEPTED", enteredIntoForceAt: null, updatedAt: now })
      .where(eq(nexusDealRooms.id, roomId));
    const pending = signers.filter((s) => s.status !== "SIGNED").length;
    await appendAudit(
      roomId,
      "Nexus Ops",
      "AutoSigned",
      `Cambió el conjunto de firmantes · estado reabierto a ACCEPTED · ${pending} pendiente(s) de firma`
    );
  }
}

export async function markMagicSent(roomId: string, email: string) {
  /**
   * Nunca regresa a MAGIC_SENT a quien ya firmó: reenviar el magic link (o
   * re-aprobar una solicitud de acceso) dejaba al firmante con `signed_at` pero
   * status MAGIC_SENT, y la consola escondía el botón de entrega del OM y todos
   * los pasos posteriores a la firma.
   */
  await db
    .update(nexusDealSigners)
    .set({
      status: "MAGIC_SENT",
      tokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    .where(
      and(
        eq(nexusDealSigners.roomId, roomId),
        eq(nexusDealSigners.email, email),
        ne(nexusDealSigners.status, "SIGNED"),
      ),
    );
}

export async function markViewed(roomId: string, email: string) {
  // Igual que markMagicSent: mirar el documento no revierte una firma.
  await db
    .update(nexusDealSigners)
    .set({ status: "VIEWED" })
    .where(
      and(
        eq(nexusDealSigners.roomId, roomId),
        eq(nexusDealSigners.email, email),
        ne(nexusDealSigners.status, "SIGNED"),
      ),
    );
}

export async function signRoom(
  roomId: string,
  email: string,
  name: string,
  opts: { wallet?: string; signature?: string; signatureMessage?: string; company?: string; role?: string; phone?: string } = {}
) {
  const now = new Date();
  await db
    .update(nexusDealSigners)
    .set({
      status: "SIGNED",
      signedAt: now,
      signatureName: name,
      wallet: opts.wallet ?? null,
      signature: opts.signature ?? null,
      signatureMessage: opts.signatureMessage ?? null,
      signatureCompany: opts.company ?? null,
      signatureRole: opts.role ?? null,
      ...(opts.phone ? { signaturePhone: opts.phone } : {}),
    })
    .where(and(eq(nexusDealSigners.roomId, roomId), eq(nexusDealSigners.email, email)));

  await appendAudit(
    roomId,
    name,
    "Signed",
    `${email} firmó on-chain${opts.wallet ? ` (${opts.wallet})` : ""}${opts.signature ? ` · sig ${opts.signature.slice(0, 12)}…` : ""}`
  );

  const roomBefore = await getRoom(roomId);
  
  // Estado del room se recalcula según el conjunto actual de firmantes:
  // todos firmaron → SIGNED; queda alguien pendiente → se reabre.
  await syncRoomSignStatus(roomId);
  
  const roomAfter = await getRoom(roomId);
  
  await sendSignatureAlert({
      roomLabel: `${roomAfter?.publicId} · ${roomAfter?.counterparty}`,
      signerName: name,
      email,
      kind: roomAfter?.kind,
      online: false,
      enteredIntoForce: roomBefore?.status !== "SIGNED" && roomAfter?.status === "SIGNED"
  });

  return roomAfter;
}

// Firma "online": el firmante abre el link público de un room con openSign,
// registra su nombre + wallet on-chain sin necesidad de email pre-registrado.
export async function signRoomOnline(
  roomId: string,
  name: string,
  opts: { wallet: string; signature: string; signatureMessage: string; company?: string; role?: string; email?: string; phone?: string }
) {
  const now = new Date();
  // El firmante se identifica por correo cuando existe (magic link). Usar la
  // wallet como clave creaba una fila nueva y dejaba al firmante real PENDING:
  // la sala nunca pasaba a SIGNED.
  const email = (opts.email ?? opts.wallet).toLowerCase();

  const existing = await db
    .select({ id: nexusDealSigners.id })
    .from(nexusDealSigners)
    .where(and(eq(nexusDealSigners.roomId, roomId), eq(nexusDealSigners.email, email)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(nexusDealSigners)
      .set({
        status: "SIGNED",
        signedAt: now,
        signatureName: name,
        wallet: opts.wallet,
        signature: opts.signature,
        signatureMessage: opts.signatureMessage,
        signatureCompany: opts.company ?? null,
        signatureRole: opts.role ?? null,
        ...(opts.phone ? { signaturePhone: opts.phone } : {}),
      })
      .where(eq(nexusDealSigners.id, existing[0].id));
  } else {
    await db.insert(nexusDealSigners).values({
      roomId,
      email,
      status: "SIGNED",
      signedAt: now,
      signatureName: name,
      wallet: opts.wallet,
      signature: opts.signature,
      signatureMessage: opts.signatureMessage,
      signatureCompany: opts.company ?? null,
      signatureRole: opts.role ?? null,
      signaturePhone: opts.phone ?? null,
    });
  }

  await appendAudit(
    roomId,
    name,
    "Signed",
    `Firma online (openSign) · ${opts.wallet} · sig ${opts.signature.slice(0, 12)}…`
  );

  const roomBefore = await getRoom(roomId);
  
  // Estado del room se recalcula según el conjunto actual de firmantes:
  // todos firmaron → SIGNED; queda alguien pendiente → se reabre.
  await syncRoomSignStatus(roomId);
  
  const roomAfter = await getRoom(roomId);

  await sendSignatureAlert({
      roomLabel: `${roomAfter?.publicId} · ${roomAfter?.counterparty}`,
      signerName: name,
      email,
      kind: roomAfter?.kind,
      online: true,
      enteredIntoForce: roomBefore?.status !== "SIGNED" && roomAfter?.status === "SIGNED"
  });

  return roomAfter;
}

export async function deleteRoom(id: string, actor: string) {
  await appendAudit(id, actor, "Room deleted", "Deal Room eliminado");
  await db.delete(nexusDealRooms).where(eq(nexusDealRooms.id, id));
}

export function publicRoomView(room: NonNullable<Awaited<ReturnType<typeof getRoomByPublicId>>>) {
  return {
    publicId: room.publicId,
    kind: room.kind,
    counterparty: room.counterparty,
    relation: room.relation,
    company: room.company,
    status: room.status,
    summary: room.summary,
    cognitiveSummary: room.cognitiveSummary,
    openSign: room.openSign,
    enteredIntoForceAt: room.enteredIntoForceAt ? room.enteredIntoForceAt.toISOString() : null,
    // NDA Engine
    ndaEnabled: room.ndaEnabled,
    ndaPhase: room.ndaPhase,
    ndaVersion: room.ndaVersion,
    signatureRequired: room.signatureRequired,
    pofEnabled: room.pofEnabled,
    sections: room.sections,
    // Room chaining
    nextRoomPublicId: null as string | null,
    nextRoomKind: null as string | null,
    nextRoomKindLabel: null as string | null,
    signers: room.signers.map(s => ({
      status: s.status,
      signedAt: s.signedAt ? s.signedAt.toISOString() : null,
      signatureName: s.signatureName,
      signatureCompany: s.signatureCompany,
      signatureRole: s.signatureRole,
      wallet: s.wallet,
      signature: s.signature,
    })),
  };
}

// Agrega una sección nueva editable al room (para extender una propuesta o
// adecuar el documento con cláusulas propias antes de firmar).
export async function addSection(roomId: string, actor: string) {
  const sections = await db
    .select({ code: nexusDealSections.code })
    .from(nexusDealSections)
    .where(eq(nexusDealSections.roomId, roomId))
    .orderBy(nexusDealSections.code);
  const code = String(sections.length + 1).padStart(2, "0").slice(0, 2);
  await db.insert(nexusDealSections).values({
    roomId,
    code,
    title: "Nueva Cláusula",
    subtitle: "En edición",
    content: "",
  });
  await db.update(nexusDealRooms).set({ updatedAt: new Date() }).where(eq(nexusDealRooms.id, roomId));
  await appendAudit(roomId, actor, "Section added", `Sección ${code} agregada (editable)`);
  return getRoom(roomId);
}

// Boilerplate legal que se anexa al convertir una propuesta en Acuerdo.
// Cada cláusula queda editable por las partes desde la consola.
const AGREEMENT_BOILERPLATE: { title: string; subtitle: string; content: string }[] = [
  {
    title: "Objeto del Acuerdo",
    subtitle: "Propósito y alcance",
    content: [
      "Las Partes acuerdan formalizar la colaboración descrita en esta propuesta, que pasa a tener carácter vinculante.",
      "El presente Acuerdo sustituye y absorbe la propuesta original, conservando su numeración y contenido salvo lo aquí modificado.",
      "Cualquier término adicional o modificación constará como cláusula y quedará refrendada por las Partes.",
    ].join("\n"),
  },
  {
    title: "Obligaciones de las Partes",
    subtitle: "Deberes y compromisos",
    content: [
      "Cada Parte cumplirá las obligaciones descritas en las secciones precedentes.",
      "Los entregables, plazos y condiciones de pago acordados en la propuesta se incorporan como Anexo de este Acuerdo.",
      "Ninguna Parte podrá ceder sus derechos u obligaciones sin consentimiento escrito de la otra.",
    ].join("\n"),
  },
  {
    title: "Confidencialidad",
    subtitle: "Protección de información",
    content: [
      "La información intercambiada bajo esta colaboración se tratará como confidencial durante la vigencia y 2 años posteriores.",
      "Queda prohibida la divulgación de información sensible del ecosistema Pandora's sin autorización previa por escrito.",
      "El incumplimiento de esta cláusula dará derecho a la Parte afectada a reclamar daños y perjuicios.",
    ].join("\n"),
  },
  {
    title: "Terminación y Ley Aplicable",
    subtitle: "Causas de extinción y jurisdicción",
    content: [
      "El Acuerdo podrá terminarse por mutuo acuerdo, incumplimiento grave, o decisión unilateral con 30 días de aviso por escrito.",
      "Las controversias se resolverán conforme a la ley del estado de Delaware, Estados Unidos.",
      "Toda enmienda requerirá firma de ambas Partes y quedará registrada en el audit trail del Deal Room.",
    ].join("\n"),
  },
  {
    title: "Firma y Entrada en Vigor",
    subtitle: "Ejecución y vigencia",
    content: [
      "El presente Acuerdo entrará en vigor a partir de su firma por todas las Partes (firma on-chain verificada).",
      "La firma electrónica de cada Parte genera un evento inmutable en el audit trail del Deal Room.",
      "Cada Parte declara tener capacidad legal para obligarse y que ha leído y entiende el contenido completo.",
    ].join("\n"),
  },
];

// Convierte una propuesta en un Acuerdo Legal en el mismo room: mantiene
// publicId, signers, audit y taskRef; anexa cláusulas legales editables y
// pasa el room a REVIEW para poder adecuar el contenido antes de firmar.
export async function convertToAgreement(roomId: string, actor: string) {
  const [room] = await db
    .select({ kind: nexusDealRooms.kind })
    .from(nexusDealRooms)
    .where(eq(nexusDealRooms.id, roomId))
    .limit(1);
  if (!room) return null;

  const sections = await db
    .select({ code: nexusDealSections.code })
    .from(nexusDealSections)
    .where(eq(nexusDealSections.roomId, roomId))
    .orderBy(nexusDealSections.code);

  let next = sections.length + 1;
  for (const block of AGREEMENT_BOILERPLATE) {
    await db.insert(nexusDealSections).values({
      roomId,
      code: String(next).padStart(2, "0").slice(0, 2),
      title: block.title,
      subtitle: block.subtitle,
      content: block.content,
    });
    next++;
  }

  const now = new Date();
  await db
    .update(nexusDealRooms)
    // Convertir un documento de lectura en acuerdo lo vuelve firmable: si no,
    // quedaría un contrato sin panel de firma.
    .set({ kind: "AGREEMENT", status: "REVIEW", signatureRequired: true, updatedAt: now })
    .where(eq(nexusDealRooms.id, roomId));
  await appendAudit(
    roomId,
    actor,
    "Converted to agreement",
    `Propuesta extendida y convertida en Acuerdo Legal · ${AGREEMENT_BOILERPLATE.length} cláusulas anexadas (editables) · estado REVIEW`
  );
  return getRoom(roomId);
}

// ── NDA ENGINE FUNCTIONS ────────────────────────────────────────────────────

/**
 * Check if an email has already signed the NDA (global bypass).
 * Returns the acceptance record if found, null otherwise.
 */
export async function hasEmailSignedNda(
  identifier: string,
  ndaVersion = "v1.0"
): Promise<{ acceptedAt: Date; wallet: string | null; signatureCompany: string | null; signatureRole: string | null } | null> {
  const normalized = identifier.toLowerCase();
  const row = await db.query.nexusNdaAcceptances.findFirst({
    where: and(
      or(
        eq(nexusNdaAcceptances.email, normalized),
        eq(nexusNdaAcceptances.wallet, normalized)
      ),
      eq(nexusNdaAcceptances.ndaVersion, ndaVersion)
    ),
    columns: { acceptedAt: true, wallet: true, signatureCompany: true, signatureRole: true },
  });
  return row ?? null;
}

/**
 * Record an NDA acceptance (used when someone signs for the first time).
 * Silently skips duplicates due to the unique index on (email, nda_version).
 */
export async function recordNdaAcceptance(input: {
  email: string;
  ndaVersion?: string;
  wallet?: string;
  signature?: string;
  signatureMessage?: string;
  signatureCompany?: string;
  signatureRole?: string;
  roomId?: string;
  ip?: string;
  userAgent?: string;
}) {
  const ndaVersion = input.ndaVersion ?? "v1.0";
  const email = input.email.toLowerCase();
  try {
    await db
      .insert(nexusNdaAcceptances)
      .values({
        email,
        ndaVersion,
        acceptedAt: new Date(),
        wallet: input.wallet ?? null,
        signature: input.signature ?? null,
        signatureMessage: input.signatureMessage ?? null,
        signatureCompany: input.signatureCompany ?? null,
        signatureRole: input.signatureRole ?? null,
        firstRoomId: input.roomId ?? null,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
      })
      .onConflictDoNothing(); // If already signed, skip silently
  } catch {
    // Already exists — bypass is already in place, nothing to do
  }
}

/**
 * Enable or disable NDA for a specific room from the admin console.
 */
export async function enableNdaForRoom(
  roomId: string,
  enabled: boolean,
  phase: "before_proposal" | "after_proposal",
  actor: string
) {
  const now = new Date();
  await db
    .update(nexusDealRooms)
    .set({ ndaEnabled: enabled, ndaPhase: phase, updatedAt: now })
    .where(eq(nexusDealRooms.id, roomId));
  await appendAudit(
    roomId,
    actor,
    enabled ? "NDA enabled" : "NDA disabled",
    `NDA ${enabled ? "habilitado" : "deshabilitado"} · fase: ${phase}`
  );
}

/**
  * Share a deal room with another internal team collaborator.
  */
export async function shareDealWithCollaborator(
  roomId: string,
  collaborator: { email: string; name?: string },
  actor: string
) {
  const room = await getRoom(roomId);
  if (!room) return null;

  const emailNorm = collaborator.email.toLowerCase().trim();
  const currentShares = (room.sharedWith as Array<{ email: string; name?: string; sharedAt: string; sharedBy: string }>) || [];

  const existingIndex = currentShares.findIndex(s => s.email.toLowerCase().trim() === emailNorm);
  const updatedShares = [...currentShares];

  if (existingIndex >= 0) {
    const prev = updatedShares[existingIndex]!;
    updatedShares[existingIndex] = {
      email: emailNorm,
      name: collaborator.name || prev.name,
      sharedAt: new Date().toISOString(),
      sharedBy: actor,
    };
  } else {
    updatedShares.push({
      email: emailNorm,
      name: collaborator.name || emailNorm,
      sharedAt: new Date().toISOString(),
      sharedBy: actor,
    });
  }

  await db
    .update(nexusDealRooms)
    .set({
      sharedWith: updatedShares,
      updatedAt: new Date(),
    })
    .where(eq(nexusDealRooms.id, roomId));

  await appendAudit(
    roomId,
    actor,
    "Deal compartido",
    `Compartido con colaborador ${collaborator.name ? `${collaborator.name} (${emailNorm})` : emailNorm} por ${actor}`
  );

  return getRoom(roomId);
}

/**
  * Revoke shared access from an internal team collaborator.
  */
export async function unshareDealWithCollaborator(
  roomId: string,
  collaboratorEmail: string,
  actor: string
) {
  const room = await getRoom(roomId);
  if (!room) return null;

  const emailNorm = collaboratorEmail.toLowerCase().trim();
  const currentShares = (room.sharedWith as Array<{ email: string; name?: string; sharedAt: string; sharedBy: string }>) || [];
  const updatedShares = currentShares.filter(s => s.email.toLowerCase().trim() !== emailNorm);

  await db
    .update(nexusDealRooms)
    .set({
      sharedWith: updatedShares,
      updatedAt: new Date(),
    })
    .where(eq(nexusDealRooms.id, roomId));

  await appendAudit(
    roomId,
    actor,
    "Acceso revocado",
    `Revocado acceso compartido a colaborador ${emailNorm} por ${actor}`
  );

  return getRoom(roomId);
}

