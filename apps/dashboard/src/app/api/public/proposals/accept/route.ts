import { NextResponse } from "next/server";
import { getRoomByPublicId, markMagicSent, updateRoom } from "@saasfly/nexus-deals-sdk";
import { handleClientAcceptance } from "@/lib/nexus/client-acceptance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEAL_PUBLIC_ID_PATTERN = /^PDR-[A-Z0-9]{4,32}$/i;
const COOLDOWN_MS = 30_000;
const recent = new Map<string, number>();

function tooFast(key: string): boolean {
  const now = Date.now();
  const last = recent.get(key);
  if (last && now - last < COOLDOWN_MS) return true;
  recent.set(key, now);
  if (recent.size > 5000) recent.clear();
  return false;
}

/**
 * `POST /api/public/proposals/accept`
 *
 * Aceptación desde la propuesta visual pública:
 *  - registra la aceptación (cliente, insignia, Growth OS de Pandora's),
 *  - dispara el correo de bienvenida con el enlace personal al PDR para firmar,
 *  - programa el cuestionario (+24 h) y el recordatorio (+48 h),
 *  - deja la sala en ACCEPTED (pendiente de firma).
 *
 * La identidad autoritativa es el firmante registrado en la sala; el body sólo
 * aporta el `dealPublicId` público. No se confía en emails ni ids del cliente.
 */
export async function POST(req: Request) {
  let body: { dealPublicId?: unknown };
  try {
    body = (await req.json()) as { dealPublicId?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const dealPublicId = typeof body.dealPublicId === "string" ? body.dealPublicId.trim().toUpperCase() : "";
  if (!DEAL_PUBLIC_ID_PATTERN.test(dealPublicId)) {
    return NextResponse.json({ ok: false, error: "Propuesta inválida." }, { status: 400 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  if (tooFast(`accept:${ip}:${dealPublicId}`)) {
    return NextResponse.json(
      { ok: false, error: "Ya recibimos tu aceptación hace un momento. Revisa tu correo." },
      { status: 429 },
    );
  }

  try {
    const room = await getRoomByPublicId(dealPublicId);
    if (!room || room.kind !== "PROPOSAL") {
      return NextResponse.json({ ok: false, error: "Propuesta no disponible." }, { status: 404 });
    }

    const pendingSigner = (room.signers ?? []).find(
      (s) => Boolean(s.email) && s.status !== "SIGNED",
    );

    if (room.status === "SIGNED" || !pendingSigner) {
      return NextResponse.json(
        {
          ok: true,
          accepted: true,
          alreadySigned: true,
          emailSent: false,
          message: "La propuesta ya está firmada. Revisa tu correo para el siguiente paso.",
        },
        { status: 200 },
      );
    }

    const result = await handleClientAcceptance({
      room,
      signerEmail: pendingSigner.email,
      name: pendingSigner.signatureName || room.counterparty || pendingSigner.email,
      phone: null,
      company: pendingSigner.signatureCompany || room.counterparty || null,
      role: pendingSigner.signatureRole || null,
      wallet: pendingSigner.wallet || null,
      signature: null,
      signedAt: new Date(),
      via: "visual_proposal",
    });

    if (!result.applied && !result.alreadyProcessed) {
      return NextResponse.json(
        { ok: false, error: "No se pudo registrar la aceptación. Intenta de nuevo." },
        { status: 500 },
      );
    }

    if (result.applied) {
      if (result.welcomeEmailSent) {
        await markMagicSent(room.id, pendingSigner.email).catch((error) => {
          console.warn("[proposals/accept] markMagicSent falló:", error);
        });
      }
      // Aceptada, pendiente de firma en el Deal Room.
      await updateRoom({
        id: room.id,
        status: "ACCEPTED",
        actor: `Aceptación visual · ${pendingSigner.email}`,
      }).catch((error) => {
        console.warn("[proposals/accept] updateRoom falló:", error);
      });
    }

    if (result.alreadyProcessed) {
      return NextResponse.json(
        {
          ok: true,
          accepted: true,
          alreadyProcessed: true,
          emailSent: false,
          message: "Tu aceptación ya estaba registrada. Revisa tu correo o abre el Deal Room para recibir tu enlace de firma.",
        },
        { status: 200 },
      );
    }

    if (!result.welcomeEmailSent) {
      return NextResponse.json(
        {
          ok: true,
          accepted: true,
          emailSent: false,
          warning:
            "Tu aceptación quedó registrada, pero no pudimos enviar el correo en este momento. Escríbenos o abre el Deal Room para recibir tu enlace.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        accepted: true,
        emailSent: true,
        message: "Aceptación registrada. Te enviamos a tu correo la bienvenida y el enlace personal para firmar tu acuerdo en el Deal Room.",
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[proposals/accept] error:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo registrar la aceptación. Intenta de nuevo." },
      { status: 500 },
    );
  }
}
