import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getRoomByPublicId, getRoom, publicRoomView, hasEmailSignedNda } from "@saasfly/nexus-deals-sdk";
import { verifyDealPreviewToken, verifyDealToken } from "@saasfly/nexus-deals-sdk";
import { KIND_LABEL } from "@saasfly/nexus-deals-sdk";
import { getNexusAuthContext } from "@saasfly/shared";
import { sectionsForViewer } from "@/lib/nexus/room-visibility";
import DealSignerClient from "./DealSignerClient";

export const dynamic = "force-dynamic";

export default async function DealPublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ token?: string; preview?: string; src?: string; pv?: string }>;
}) {
  const { publicId } = await params;
  const { token, preview, src, pv } = await searchParams;
  const srcCode = typeof src === "string" ? src.trim().slice(0, 64) : null;

  const room = await getRoomByPublicId(publicId);
  if (!room) notFound();

  let signerEmail: string | null = null;
  let expectedWallet: string | null = null;
  let rawTokenForClient: string | null = null;
  let creatorPreview = false;

  // Creator / Admin Preview Bypass
  if (preview === "true") {
    const reqHeaders = await headers();
    const auth = await getNexusAuthContext(reqHeaders);
    
    const isAuthorizedRole = ["SUPER_ADMIN", "ADMIN", "MARKETING", "MANAGER", "OPERATOR"].includes(auth.role || "");
    const isCreator = auth.email === room.createdBy || auth.wallet?.toLowerCase() === room.createdBy?.toLowerCase();
    
    if (auth.isAuthenticated && (isAuthorizedRole || isCreator)) {
      signerEmail = auth.email || "creator@pandoras.finance";
      rawTokenForClient = "creator-preview-token";
      creatorPreview = true;
    }
  }

  // Revisión del operador: enlace corto de sólo lectura, sin firmante ni firma.
  let operatorPreview = false;
  if (!signerEmail && typeof pv === "string" && pv) {
    const previewPayload = verifyDealPreviewToken(pv);
    if (previewPayload && previewPayload.sub === publicId) {
      signerEmail = previewPayload.actor || "operador";
      rawTokenForClient = "creator-preview-token";
      operatorPreview = true;
    }
  }

  // Regular Magic Link Flow
  if (!signerEmail && typeof token === "string" && token) {
    const payload = verifyDealToken(token);
    if (payload && payload.sub === publicId && payload.type === "deal_access") {
      signerEmail = payload.email;
      rawTokenForClient = token;
      
      const signer = room.signers.find((s) => s.email === signerEmail);
      if (signer?.wallet) {
        expectedWallet = signer.wallet;
      } else {
        const ndaRecord = await hasEmailSignedNda(signerEmail, room.ndaVersion || "v1.0");
        if (ndaRecord?.wallet) {
          expectedWallet = ndaRecord.wallet;
        }
      }
    }
  }

  // Verdad del servidor sobre la firma: la UI no debe ofrecer la prueba de fondos
  // si no existe una aceptación registrada para este correo. El bypass del
  // creador (que sí usa /api/public/deals/[id]/nda) NO cuenta como firma.
  const ndaSignedOnServer = signerEmail
    ? Boolean(await hasEmailSignedNda(signerEmail, room.ndaVersion || "v1.0"))
    : false;

  const view = publicRoomView(room);

  // La sala pinta "firma el NDA para desbloquear", pero hasta aquí el texto de
  // todas las secciones ya viajaba en el payload: cualquiera podía leerlo en el
  // código fuente sin firmar. La confidencialidad se resuelve en el servidor, no
  // con un `display:none`. Si no hay NDA firmado (ni vista de operador/creador),
  // se envían los títulos y ningún contenido.
  const hasFullAccess = creatorPreview || operatorPreview || ndaSignedOnServer;
  view.sections = sectionsForViewer(view.sections, { ndaEnabled: view.ndaEnabled, hasFullAccess });

  // Filter out the creator from the signers list so it appears as a true B2B agreement
  // where the only public signer required is the counterparty.
  if (room.createdBy) {
    view.signers = view.signers.filter((_, idx) => room.signers[idx]?.email !== room.createdBy);
  }

  // If no magic link token is provided, obscure PII from the signers to prevent unauthorized enumeration
  if (!signerEmail) {
    view.signers = view.signers.map(s => ({
      ...s,
      signatureName: s.signatureName ? s.signatureName.charAt(0) + '***' : null,
      signatureCompany: s.signatureCompany ? s.signatureCompany.charAt(0) + '***' : null,
      signatureRole: s.signatureRole ? s.signatureRole.charAt(0) + '***' : null,
    }));
  }

  // Room chaining: resolve next room's publicId
  if (room.nextRoomId) {
    const nextRoom = await getRoom(room.nextRoomId);
    if (nextRoom) {
      view.nextRoomPublicId = nextRoom.publicId;
      view.nextRoomKind = nextRoom.kind;
      view.nextRoomKindLabel = KIND_LABEL[nextRoom.kind as keyof typeof KIND_LABEL] ?? nextRoom.kind;
    }
  }

  return (
    <DealSignerClient
      publicId={publicId}
      room={view}
      initialEmail={signerEmail}
      rawToken={rawTokenForClient}
      expectedWallet={expectedWallet}
      ndaSigned={ndaSignedOnServer}
      srcCode={srcCode}
      operatorPreview={operatorPreview}
    />
  );
}
