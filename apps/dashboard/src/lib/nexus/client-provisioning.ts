import { db } from "@saasfly/db-core";
import {
  clients,
  hermesKnowledge,
  installedProducts,
  marketingLeads,
  nexusDealAuditEvents,
  projects,
} from "@saasfly/db-core";
import { and, eq } from "@saasfly/db-core";
import { generatePortalToken, normalizeProductKey, sendEmail } from "@saasfly/shared";
import { TenantProvisioner } from "@saasfly/hermes-core";
import { sendDealRoomAlert } from "@saasfly/nexus-deals-sdk";
import {
  normalizeSlug,
  provisionTenant,
  TenantProvisioningError,
} from "@/lib/platform/tenant-provisioning";
import { appBaseUrl } from "./client-onboarding-emails";
import { resolveClientByReference } from "./client-reference";

/**
 * Aprovisionamiento de un cliente que YA aceptó su propuesta.
 *
 * - Crea tenant con HERMES + GROWTH_OS + MEDIA_CO (sin wallet, mismo backend
 *   canónico que el alta self-serve).
 * - Extiende la gracia operativa a 90 días (piloto comercial) en lugar del trial
 *   de 7 días.
 * - Emite magic link al portal y lo envía al correo del cliente.
 * - Carga claims/conocimiento aprobado de Hermes con los datos del cuestionario.
 * - Actualiza el lead de Growth de Pandora's y deja audit trail.
 *
 * Idempotente: si el cliente ya tiene `tenantSlug` y el proyecto existe, no
 * vuelve a crear tenant; sólo reenvía acceso si se pide.
 */

export interface ProvisionAcceptedClientInput {
  clientId?: string | null;
  email?: string | null;
  dealPublicId?: string | null;
  actor?: string;
  sendMagicLink?: boolean;
}

export interface ProvisionAcceptedClientResult {
  ok: boolean;
  code?: "NOT_FOUND" | "NOT_ACCEPTED" | "PROVISION_FAILED";
  error?: string;
  clientId?: string;
  slug?: string;
  projectId?: number;
  portalUrl?: string;
  magicLinkSent?: boolean;
  alreadyProvisioned?: boolean;
  hermesProvisioned?: boolean;
  missing?: string;
}

const PILOT_DAYS = 90;
const PRODUCTS = ["HERMES", "GROWTH_OS", "MEDIA_CO"];

function normalizeEmail(value: string | null | undefined): string {
  return String(value || "").trim().toLowerCase();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function slugCandidates(name: string, email: string): string[] {
  const fromName = normalizeSlug(name || email.split("@")[0] || "cliente");
  const base = fromName.length >= 3 ? fromName : `cliente-${fromName || "nuevo"}`;
  return [base, `${base}-cliente`, `${base}-2`, `${base}-3`, `${base}-4`];
}

async function findProjectBySlug(slug: string) {
  const [row] = await db
    .select({ id: projects.id, slug: projects.slug, title: projects.title })
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);
  return row ?? null;
}

async function sendPortalAccessEmail(input: {
  to: string;
  firstName: string;
  company: string;
  slug: string;
  magicLink: string;
}): Promise<boolean> {
  const base = appBaseUrl();
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Tu acceso al portal</title></head>
<body style="margin:0;padding:0;background-color:#070B12;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#070B12;">
    <tr><td align="center" style="padding:36px 14px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background:#0F1722;border:1px solid rgba(201,153,96,0.25);border-radius:18px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#0A151F 0%,#16263A 100%);padding:28px;text-align:center;">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(201,153,96,0.85);margin-bottom:8px;">PANDORA'S · PORTAL DE CLIENTE</div>
          <div style="font-size:23px;font-weight:700;color:#ffffff;">Tu espacio está listo</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.55);margin-top:6px;">${input.company}</div>
        </td></tr>
        <tr><td style="padding:28px 30px 30px;">
          <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:rgba(255,255,255,0.82);">
            Hola <strong style="color:#ffffff;">${input.firstName}</strong>,<br/><br/>
            El espacio de <strong style="color:#ffffff;">${input.company}</strong> quedó aprovisionado. Entra con este enlace personal para ver tu portal, tus productos y el seguimiento.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">
            <tr><td align="center">
              <a href="${input.magicLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#C99960,#E9C58F);color:#081018;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:10px;">Entrar a mi portal →</a>
            </td></tr>
          </table>
          <div style="padding:14px 16px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:10px;font-size:12px;line-height:1.8;color:rgba(255,255,255,0.66);">
            <strong style="color:#ffffff;">Accesos</strong><br/>
            · Portal: <span style="font-family:monospace;color:#E9C58F;">/portal/${input.slug}</span><br/>
            · Developer Hub del tenant: <a href="${base}/portal/${input.slug}/developers" style="color:#C99960;text-decoration:none;">${base}/portal/${input.slug}/developers</a><br/>
            · Documentación para desarrolladores: <a href="${base}/developers/docs" style="color:#C99960;text-decoration:none;">${base}/developers/docs</a>
          </div>
          <p style="margin:16px 0 0;font-size:12px;color:rgba(255,255,255,0.42);text-align:center;line-height:1.6;">
            Este enlace es personal y expira en 7 días. Puedes solicitar otro desde el portal.<br/>
            Pandora's Group · Cliente · Documento confidencial
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const sent = await sendEmail({
    to: input.to,
    from: process.env.RESEND_FROM_EMAIL ?? "Pandora's Group <hello@pandoras.finance>",
    subject: `Tu acceso al portal de Pandora's · ${input.company}`,
    html,
    tags: [
      { name: "flow", value: "client_portal_access" },
      { name: "tenant", value: input.slug.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 40) },
    ],
  });
  return Boolean(sent.success);
}

async function bootstrapHermesForClient(input: {
  slug: string;
  company: string;
  email: string;
  questionnaire: Record<string, unknown>;
  summary?: string | null;
  actor: string;
}): Promise<boolean> {
  const q = asRecord(input.questionnaire);
  // Los claims con cifras de Celeste (104 fracciones, precios Huatulco) sólo aplican
  // a Celeste. Cualquier otro cliente recibe claims genéricos sin inventar datos.
  const isCeleste = /celeste/i.test(input.company) || /celeste/i.test(input.email);
  const location = isCeleste
    ? "Huatulco, Oaxaca, México"
    : typeof q.location === "string" && q.location.trim()
      ? q.location.trim()
      : "Por confirmar";
  const legalEntity =
    typeof q.legalName === "string" && q.legalName.trim()
      ? q.legalName.trim()
      : input.company;
  const claims = isCeleste ? [
    {
      claimId: "claim_celeste_inventario",
      category: "FACT" as const,
      canonicalAssertion:
        "Inventario objetivo: 104 fracciones disponibles, el 50% restante del inventario fraccional.",
      permittedPhrasings: ["104 fracciones", "50% restante del inventario fraccional"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: "claim_celeste_precios",
      category: "FACT" as const,
      canonicalAssertion:
        "Precios de referencia: 2 recámaras ≈ USD 138,000; 3 recámaras ≈ USD 181,000; ticket promedio ≈ USD 155,000.",
      permittedPhrasings: ["USD 138,000", "USD 181,000", "USD 155,000"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: "claim_celeste_ubicacion",
      category: "FACT" as const,
      canonicalAssertion: `Ubicación del proyecto: ${location}.`,
      permittedPhrasings: ["Huatulco", "Oaxaca"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: "claim_celeste_alcance",
      category: "PRODUCT_BOUNDARY" as const,
      canonicalAssertion:
        "La colaboración se enfoca en la venta del inventario fraccional restante; no incluye operación hotelera ni administración del inmueble.",
      permittedPhrasings: ["venta fraccional", "no incluye operación hotelera"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: "claim_celeste_limites",
      category: "PRODUCT_BOUNDARY" as const,
      canonicalAssertion:
        "No se garantizan ventas, prospectos ni visitas. El resultado depende también de la oferta, disponibilidad y velocidad de cierre del equipo comercial.",
      permittedPhrasings: ["no se garantizan ventas", "sin garantía de resultados"],
      disclosureClearance: "PUBLIC" as const,
    },
  ] : [
    {
      claimId: `claim_${input.slug}_contexto`,
      category: "FACT" as const,
      canonicalAssertion:
        "Los datos de inventario, precios, ubicación y alcance se confirman con el cliente durante el onboarding; si faltan, no se inventan.",
      permittedPhrasings: ["datos por confirmar con el cliente"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: `claim_${input.slug}_alcance`,
      category: "PRODUCT_BOUNDARY" as const,
      canonicalAssertion:
        "La colaboración se enfoca en estrategia, captación, CRM, contenido, atención asistida y medición según el alcance acordado; no incluye operación hotelera, administración del inmueble ni estructura legal o financiera.",
      permittedPhrasings: ["alcance acordado", "no incluye operación hotelera"],
      disclosureClearance: "PUBLIC" as const,
    },
    {
      claimId: `claim_${input.slug}_limites`,
      category: "PRODUCT_BOUNDARY" as const,
      canonicalAssertion:
        "No se garantizan ventas, prospectos ni visitas. El resultado depende también de la oferta, disponibilidad y velocidad de cierre del equipo comercial.",
      permittedPhrasings: ["no se garantizan ventas", "sin garantía de resultados"],
      disclosureClearance: "PUBLIC" as const,
    },
  ];

  let hermesOk = false;
  try {
    await TenantProvisioner.provisionTenantIntelligence({
      tenantId: input.slug,
      organizationName: input.company,
      agentName: `Hermes · ${input.company}`,
      projectMetadata: {
        location,
        legalEntity,
        websiteUrl: typeof q.website === "string" ? q.website : undefined,
      },
      customClaims: claims,
      persona: isCeleste
        ? `Asistente comercial de ${input.company} para la venta de fracciones disponibles en Huatulco. Responde con datos confirmados y escala a una persona cuando falte información.`
        : `Asistente comercial de ${input.company}. Responde solo con datos confirmados y escala a una persona cuando falte información.`,
      forbiddenTerms: [
        "rendimiento garantizado",
        "ganancia asegurada",
        "sin riesgo",
        "operación hotelera",
      ],
    });
    hermesOk = true;
  } catch (error) {
    console.error("[ClientProvisioning] Hermes provision failed:", error instanceof Error ? error.message : error);
  }

  // Conocimiento base legible por KnowledgeService (además de los claims).
  const baseFacts = [
    {
      id: `hk_${input.slug}_inventario`,
      organizationId: input.slug,
      dimension: "business",
      key: "onboarding_inventario",
      content:
        `${input.company}: inventario fraccional disponible de 104 fracciones (50% restante). ` +
        "Precios de referencia: 2 recámaras ≈ USD 138,000; 3 recámaras ≈ USD 181,000; promedio ≈ USD 155,000.",
      status: "ACTIVE",
      visibility: "PUBLIC",
      classification: "PUBLIC",
      authority: "CANONICAL",
      version: 1,
      source: "OWNER_INPUT",
      sourceReference: "client_onboarding_questionnaire",
      createdBy: input.actor,
    },
    {
      id: `hk_${input.slug}_alcance`,
      organizationId: input.slug,
      dimension: "business",
      key: "onboarding_alcance",
      content: isCeleste
        ? "La colaboración de Pandora's se enfoca en la venta del inventario fraccional restante: estrategia, captación, CRM, contenido, campañas, atención asistida y medición. " +
          "No incluye operación hotelera ni administración del inmueble. No se garantizan ventas, prospectos ni visitas."
        : "La colaboración de Pandora's se enfoca en estrategia, captación, CRM, contenido, atención asistida y medición según el alcance acordado. " +
          "No incluye operación hotelera ni administración del inmueble. No se garantizan ventas, prospectos ni visitas.",
      status: "ACTIVE",
      visibility: "PUBLIC",
      classification: "PUBLIC",
      authority: "CANONICAL",
      version: 1,
      source: "OWNER_INPUT",
      sourceReference: "client_onboarding_questionnaire",
      createdBy: input.actor,
    },
    {
      id: `hk_${input.slug}_siguientes`,
      organizationId: input.slug,
      dimension: "business",
      key: "onboarding_siguientes_pasos",
      content: isCeleste
        ? "Siguientes pasos del cliente: completar accesos y materiales, validar inventario/precios, reglas de la Estancia Discovery y presupuesto de pauta; " +
          "el equipo de Pandora's coordina el kickoff de la semana 1 y el reporte semanal."
        : "Siguientes pasos del cliente: completar accesos y materiales, validar el alcance y los datos comerciales; " +
          "el equipo de Pandora's coordina el kickoff y el reporte semanal.",
      status: "ACTIVE",
      visibility: "PUBLIC",
      classification: "PUBLIC",
      authority: "CANONICAL",
      version: 1,
      source: "OWNER_INPUT",
      sourceReference: "client_onboarding_questionnaire",
      createdBy: input.actor,
    },
  ];
  const facts = isCeleste
    ? baseFacts
    : baseFacts.map((fact) =>
        fact.id.endsWith("_inventario")
          ? {
              ...fact,
              key: "onboarding_contexto",
              content: `${input.company}: datos de inventario, precios y ubicación por confirmar con el cliente durante el onboarding.`,
            }
          : fact,
      );

  try {
    await db.insert(hermesKnowledge).values(facts).onConflictDoNothing();
  } catch (error) {
    console.error("[ClientProvisioning] No se pudo insertar conocimiento base de Hermes:", error);
  }

  return hermesOk;
}

export async function provisionAcceptedClient(
  input: ProvisionAcceptedClientInput,
): Promise<ProvisionAcceptedClientResult> {
  const client = await resolveClientByReference(input);

  if (!client) {
    return { ok: false, code: "NOT_FOUND", error: "Cliente no encontrado." };
  }

  const meta = asRecord(client.metadata);
  const acceptance = asRecord(meta.clientAcceptance);
  if (acceptance.status !== "ACCEPTED") {
    return {
      ok: false,
      code: "NOT_ACCEPTED",
      error: "El cliente no tiene una propuesta aceptada registrada.",
      clientId: client.id,
    };
  }
  if (input.dealPublicId && acceptance.dealPublicId !== input.dealPublicId) {
    return {
      ok: false,
      code: "NOT_ACCEPTED",
      error: "La aceptación no corresponde a este Deal Room.",
      clientId: client.id,
    };
  }

  const ownerEmail = normalizeEmail(client.email);
  if (!ownerEmail) {
    return { ok: false, code: "PROVISION_FAILED", error: "El cliente no tiene email.", clientId: client.id };
  }

  const questionnaire = asRecord(meta.onboardingQuestionnaire);
  const company = client.name || ownerEmail;
  const actor = input.actor || "client_onboarding";
  const base = appBaseUrl();

  let slug = typeof meta.tenantSlug === "string" ? meta.tenantSlug : "";
  let projectId: number | null = null;
  let alreadyProvisioned = false;

  if (slug) {
    const existing = await findProjectBySlug(slug);
    if (existing) {
      projectId = existing.id;
      alreadyProvisioned = true;
    } else {
      slug = "";
    }
  }

  if (!slug) {
    const candidates = slugCandidates(company, ownerEmail);
    let provisioned: Awaited<ReturnType<typeof provisionTenant>> | null = null;
    let lastError: unknown = null;
    for (const candidate of candidates) {
      try {
        provisioned = await provisionTenant({
          name: company,
          slug: candidate,
          ownerEmail,
          description: `Cliente aceptado PDR ${String(acceptance.dealPublicId ?? "")} · ${company}`,
          products: PRODUCTS,
          actor,
        });
        break;
      } catch (error) {
        lastError = error;
        if (
          error instanceof TenantProvisioningError &&
          (error.code === "SLUG_TAKEN" || error.code === "RESERVED_SLUG")
        ) {
          continue;
        }
        throw error;
      }
    }
    if (!provisioned) {
      return {
        ok: false,
        code: "PROVISION_FAILED",
        error: lastError instanceof Error ? lastError.message : "No se pudo aprovisionar el tenant.",
        clientId: client.id,
      };
    }
    slug = provisioned.slug;
    projectId = provisioned.projectId;

    // Piloto comercial de 90 días (no el trial de 7 días).
    const trialEndsAt = new Date(Date.now() + PILOT_DAYS * 24 * 60 * 60 * 1000);
    await db
      .update(projects)
      .set({ trialEndsAt, trialStatus: "ACTIVE", updatedAt: new Date() })
      .where(eq(projects.id, projectId));
  }

  if (projectId === null) {
    return { ok: false, code: "PROVISION_FAILED", error: "No se pudo resolver el proyecto del tenant.", clientId: client.id };
  }
  const resolvedProjectId = projectId;

  // Magic link al portal del tenant (reutiliza el mecanismo canónico).
  let magicLinkSent = false;
  try {
    const [installed] = await db
      .select({ id: installedProducts.id, product: installedProducts.product })
      .from(installedProducts)
      .where(eq(installedProducts.projectId, resolvedProjectId))
      .limit(1);
    if (!installed) throw new Error("El tenant no tiene producto instalado.");
    const product = normalizeProductKey(installed.product) ?? "HERMES";
    const token = generatePortalToken(installed.id, resolvedProjectId, product.toLowerCase());
    const magicLink = `${base}/portal/login?token=${encodeURIComponent(token)}&return=${encodeURIComponent(`/portal/${slug}/overview`)}`;
    if (input.sendMagicLink !== false) {
      magicLinkSent = await sendPortalAccessEmail({
        to: ownerEmail,
        firstName: String(acceptance.signerName ?? client.name ?? "equipo").split(/\s+/)[0] || "equipo",
        company,
        slug,
        magicLink,
      });
    }
  } catch (error) {
    console.error("[ClientProvisioning] No se pudo generar/enviar magic link:", error);
  }

  let hermesProvisioned = Boolean(meta.hermesProvisioned);
  if (!alreadyProvisioned || !hermesProvisioned) {
    hermesProvisioned = await bootstrapHermesForClient({
      slug,
      company,
      email: ownerEmail,
      questionnaire,
      summary: typeof meta.notes === "string" ? meta.notes : null,
      actor,
    });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const portalUrl = `/portal/${slug}/overview`;

  try {
    await db
      .update(clients)
      .set({
        metadata: {
          ...meta,
          tenantSlug: slug,
          tenantProjectId: projectId,
          portalUrl,
          provisionedAt: nowIso,
          provisionedBy: actor,
          hermesProvisioned,
          hermesProvisionedAt: hermesProvisioned ? nowIso : meta.hermesProvisionedAt ?? null,
        },
        updatedAt: now,
      })
      .where(eq(clients.id, client.id));
  } catch (error) {
    console.error("[ClientProvisioning] No se pudo actualizar metadata del cliente:", error);
  }

  // Sincronizar lead de Growth de Pandora's.
  try {
    const [pandoras] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.slug, "pandoras"))
      .limit(1);
    if (pandoras) {
      const [lead] = await db
        .select({ id: marketingLeads.id, metadata: marketingLeads.metadata })
        .from(marketingLeads)
        .where(and(eq(marketingLeads.projectId, pandoras.id), eq(marketingLeads.email, ownerEmail)))
        .limit(1);
      if (lead) {
        const leadMeta = asRecord(lead.metadata);
        await db
          .update(marketingLeads)
          .set({
            metadata: {
              ...leadMeta,
              tenantSlug: slug,
              tenantProjectId: projectId,
              provisioned: true,
              provisionedAt: nowIso,
              hermesProvisioned,
            },
            nextStep: "Kickoff semana 1 y carga de accesos",
            lastEngagementAt: now,
            updatedAt: now,
          })
          .where(eq(marketingLeads.id, lead.id));
      }
    }
  } catch (error) {
    console.error("[ClientProvisioning] No se pudo actualizar lead de Growth:", error);
  }

  // Audit trail + aviso al operador (best-effort).
  const dealRoomId = typeof acceptance.dealRoomId === "string" ? acceptance.dealRoomId : null;
  if (dealRoomId) {
    try {
      await db.insert(nexusDealAuditEvents).values({
        roomId: dealRoomId,
        actor,
        action: alreadyProvisioned ? "Cliente re-acceso al portal" : "Cliente aprovisionado · tenant + Hermes",
        detail: `tenant=${slug} · projectId=${projectId} · hermes=${hermesProvisioned} · magicLink=${magicLinkSent}`,
        at: now,
      });
    } catch (error) {
      console.warn("[ClientProvisioning] audit failed:", error);
    }
    try {
      await sendDealRoomAlert({
        roomLabel: `${String(acceptance.dealPublicId ?? "")} · ${company}`,
        action: alreadyProvisioned ? "Acceso al portal reenviado" : "Cliente aprovisionado",
        actor,
        detail: `Tenant: ${slug} · Hermes: ${hermesProvisioned ? "listo" : "pendiente"} · Portal: ${base}${portalUrl} · Magic link: ${magicLinkSent ? "enviado" : "no enviado"}`,
      });
    } catch {
      /* alerta best-effort */
    }
  }

  return {
    ok: true,
    clientId: client.id,
    slug,
    projectId: projectId ?? undefined,
    portalUrl,
    magicLinkSent,
    alreadyProvisioned,
    hermesProvisioned,
  };
}
