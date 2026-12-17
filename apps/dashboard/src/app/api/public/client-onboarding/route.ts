import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@saasfly/db-core";
import { clients } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";
import { verifyClientOnboardingToken } from "@/lib/nexus/client-onboarding-token";
import { provisionAcceptedClient } from "@/lib/nexus/client-provisioning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const text = (max = 2000) => z.string().trim().max(max);
const optionalText = (max = 2000) => text(max).optional().or(z.literal(""));

const OnboardingSchema = z.object({
  legalName: text(255),
  taxId: text(64),
  legalRepresentative: text(255),
  fiscalAddress: text(500),
  privacyContact: text(255),
  privacyAccepted: z.literal(true),
  website: optionalText(500),
  inventoryCount: optionalText(120),
  pricingNotes: optionalText(2000),
  discoveryRules: optionalText(2000),
  adAccounts: optionalText(1000),
  brandAssets: optionalText(1000),
  billingCurrency: optionalText(32),
  approver: optionalText(255),
  whatsappNumber: optionalText(64),
  notes: optionalText(2000),
});

/**
 * `POST /api/public/client-onboarding`
 *
 * Alta B2B sin wallet: el cliente que ya aceptó su propuesta recibe un enlace
 * personal firmado, completa el cuestionario y el servidor aprovisiona su
 * tenant con los productos acordados + Hermes y envía el acceso al portal.
 *
 * Autoridad: token HMAC firmado (clientId + dealPublicId + email). No se confía
 * en ningún id del body para resolver el cliente.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token : "";
  const payload = verifyClientOnboardingToken(token);
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "El enlace de alta es inválido o expiró." },
      { status: 401 },
    );
  }

  const parsed = OnboardingSchema.safeParse(body.answers ?? body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Faltan datos obligatorios del cuestionario.", issues: parsed.error.issues.map((i) => i.path.join(".")) },
      { status: 400 },
    );
  }

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, payload.clientId))
    .limit(1);

  if (!client || String(client.email || "").toLowerCase() !== payload.email) {
    return NextResponse.json({ ok: false, error: "Cliente no encontrado." }, { status: 404 });
  }

  const currentMeta = (client.metadata as Record<string, unknown> | null) ?? {};
  const acceptance = (currentMeta.clientAcceptance as Record<string, unknown> | null) ?? {};
  if (acceptance.status !== "ACCEPTED" || acceptance.dealPublicId !== payload.dealPublicId) {
    return NextResponse.json(
      { ok: false, error: "No hay una propuesta aceptada válida para este enlace." },
      { status: 403 },
    );
  }

  const now = new Date();
  const answers = parsed.data;
  const nextMeta = {
    ...currentMeta,
    onboardingQuestionnaire: {
      ...answers,
      submittedAt: now.toISOString(),
      privacyNoticeAcceptedAt: now.toISOString(),
      source: "client_onboarding_token",
    },
    privacyNoticeAcceptedAt: now.toISOString(),
    dpaRequested: true,
  };

  await db
    .update(clients)
    .set({ metadata: nextMeta, updatedAt: now })
    .where(eq(clients.id, client.id));

  try {
    const provision = await provisionAcceptedClient({
      clientId: client.id,
      dealPublicId: payload.dealPublicId,
      actor: "client_self_onboarding",
      sendMagicLink: true,
    });

    if (!provision.ok) {
      return NextResponse.json(
        {
          ok: true,
          questionnaireSaved: true,
          provisioned: false,
          error: provision.error ?? "El cuestionario se guardó, pero el aprovisionamiento quedó pendiente.",
        },
        { status: 202 },
      );
    }

    return NextResponse.json({
      ok: true,
      questionnaireSaved: true,
      provisioned: true,
      slug: provision.slug,
      portalUrl: provision.portalUrl,
      developerHubUrl: `/portal/${provision.slug}/developers`,
      docsUrl: "/developers/docs",
      magicLinkSent: provision.magicLinkSent,
      alreadyProvisioned: provision.alreadyProvisioned,
      hermesProvisioned: provision.hermesProvisioned,
    });
  } catch (error) {
    console.error("[client-onboarding] provisioning error:", error);
    return NextResponse.json(
      {
        ok: true,
        questionnaireSaved: true,
        provisioned: false,
        error: "El cuestionario se guardó, pero el aprovisionamiento falló. El equipo de Pandora's lo revisará.",
      },
      { status: 202 },
    );
  }
}
