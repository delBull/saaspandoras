/**
 * Captura canónica de leads de las verticales de Pandora's (Hermes, Growth, RWA).
 *
 * Reutiliza el mecanismo existente (`/api/v1/marketing/leads/register` y
 * `/api/v1/public/email-consent`) en lugar de duplicar la ingesta:
 *  - resuelve el proyecto de plataforma por slug (`pandoras`), nunca por id fijo;
 *  - fija en servidor `vertical`, `scope: b2b`, tags y consentimiento;
 *  - registra el lead (Growth Engine, webhook, aviso al equipo) y, sólo con
 *    consentimiento explícito y correo, la fila de `email_consents` que alimenta
 *    la secuencia (`landing_*` → `pandoras_saas` / `pandoras_rwa`).
 *
 * El origen interno del dashboard se presenta desde el dominio de marketing
 * configurado, nunca desde un header que mande el cliente.
 */
import { NextRequest } from "next/server";
import { resolvePlatformProject } from "./platform-project";
import { POST as registerLeadRoute } from "@/app/api/v1/marketing/leads/register/route";
import { POST as emailConsentRoute } from "@/app/api/v1/public/email-consent/route";

export type VerticalLeadKey = "hermes" | "growth" | "rwa";

export type VerticalLeadIntent = "invest" | "explore" | "whitelist" | "earn" | "other";

export interface RegisterVerticalLeadInput {
  vertical: VerticalLeadKey;
  name: string;
  email?: string;
  phoneNumber?: string;
  companyName?: string;
  /** Origen del lead: `landing_hermes`, `landing_growth`, `landing_rwa`, `nexus_kyc_internal`… */
  source: string;
  /** URL/página donde se capturó. */
  origin?: string;
  /** Consentimiento explícito para contacto y secuencia de correo. Por defecto `false`. */
  consent?: boolean;
  intent?: VerticalLeadIntent;
  /** Tags extra; el vertical se agrega siempre. El endpoint antepone `B2B_`. */
  tags?: string[];
  metadata?: Record<string, unknown>;
  productFamily?: string;
  product?: string;
  /** Base URL del propio dashboard para la llamada interna. */
  internalBaseUrl?: string;
  /** Atribución UTM/gclid a reenviar al consentimiento. */
  attribution?: Record<string, string>;
  /** IP/cliente original para la evidencia de consentimiento. */
  clientIp?: string | null;
  userAgent?: string | null;
}

export interface RegisterVerticalLeadResult {
  ok: boolean;
  leadId?: string;
  alreadyRegistered?: boolean;
  projectId?: number;
  projectSlug?: string;
  emailConsent?: "REGISTERED" | "FAILED" | "SKIPPED";
  error?: string;
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function resolveBaseUrl(explicit?: string): string {
  if (explicit && explicit.trim()) return trimTrailingSlash(explicit.trim());
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_DASHBOARD_URL;
  if (configured && configured.trim()) return trimTrailingSlash(configured.trim());
  return "https://dash.pandoras.finance";
}

/** Origen que ve el dashboard para tolerar la llamada interna (dominio propio). */
function internalOrigin(): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_MARKETING_URL ||
    "https://pandoras.finance";
  return trimTrailingSlash(configured);
}

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export async function registerVerticalLead(
  input: RegisterVerticalLeadInput,
): Promise<RegisterVerticalLeadResult> {
  const name = input.name?.trim();
  const email = input.email?.trim().toLowerCase() || undefined;
  const phoneNumber = input.phoneNumber?.replace(/[^0-9+]/g, "").trim() || undefined;
  const source = input.source?.trim();

  if (!name || (!email && !phoneNumber) || !source) {
    return { ok: false, error: "INVALID_VERTICAL_LEAD_INPUT" };
  }

  // 1. Proyecto de plataforma por slug. Un fallo de DB se reporta; nunca se
  //    inventa un id.
  let project: Awaited<ReturnType<typeof resolvePlatformProject>>;
  try {
    project = await resolvePlatformProject();
  } catch (error) {
    console.error(
      "[vertical-leads] PLATFORM_PROJECT_UNAVAILABLE:",
      error instanceof Error ? error.message : error,
    );
    return { ok: false, error: "PLATFORM_PROJECT_UNAVAILABLE" };
  }
  if (!project) {
    console.error("[vertical-leads] PLATFORM_PROJECT_NOT_RESOLVED: falta projects.slug=pandoras");
    return { ok: false, error: "PLATFORM_PROJECT_NOT_RESOLVED" };
  }

  // 2. Metadata canónica: vertical + tags + campos reales del formulario.
  const verticalTag = input.vertical.toUpperCase();
  const tags = Array.from(
    new Set([
      ...(input.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
      verticalTag,
    ]),
  );
  const metadata: Record<string, unknown> = {
    ...(input.metadata ?? {}),
    source,
    source_detail: source,
    vertical: input.vertical,
    tags,
    ...(input.companyName?.trim() ? { company: input.companyName.trim() } : {}),
  };

  const consent = input.consent === true;
  const baseUrl = resolveBaseUrl(input.internalBaseUrl);
  const originHeader = internalOrigin();
  const forwardedHeaders: Record<string, string> = {};
  if (input.clientIp) forwardedHeaders["x-forwarded-for"] = input.clientIp;
  if (input.userAgent) forwardedHeaders["user-agent"] = input.userAgent.slice(0, 300);

  // 3. Lead por el mecanismo canónico (Growth Engine + webhook + aviso equipo).
  //    Se invoca el handler del route en proceso: mismo contrato y validaciones,
  //    sin salto HTTP/latencia extra ni dependencia de cold starts.
  interface RegisterApiResponse {
    success?: boolean;
    id?: string;
    alreadyRegistered?: boolean;
    error?: string;
  }
  let registerData: RegisterApiResponse | null = null;
  let registerStatus = 0;
  try {
    const registerRequest = new NextRequest(`${baseUrl}/api/v1/marketing/leads/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: originHeader,
        ...forwardedHeaders,
      },
      body: JSON.stringify({
        projectId: project.slug,
        scope: "b2b",
        consent,
        intent: input.intent ?? "explore",
        email,
        name,
        phoneNumber,
        origin: input.origin,
        productFamily: input.productFamily,
        product: input.product,
        metadata,
      }),
    });
    const response = await registerLeadRoute(registerRequest);
    registerStatus = response.status;
    registerData = (await response.json().catch(() => null)) as RegisterApiResponse | null;
  } catch (error) {
    console.error(
      `[vertical-leads] register failed vertical=${input.vertical}:`,
      error instanceof Error ? error.message : error,
    );
    return { ok: false, error: "LEAD_REGISTER_UNAVAILABLE" };
  }

  const leadId = registerData?.id ? String(registerData.id) : undefined;
  if (registerStatus < 200 || registerStatus >= 300 || !registerData?.success || !leadId) {
    console.error(
      `[vertical-leads] register failed (${registerStatus}) vertical=${input.vertical}: ${
        registerData?.error ?? "unknown"
      }`,
    );
    return {
      ok: false,
      error: registerData?.error || `LEAD_REGISTER_FAILED_${registerStatus}`,
    };
  }

  // 4. Consentimiento de correo → secuencia del tenant. Sólo con opt-in
  //    explícito y correo; si falla, el lead ya quedó registrado y se reporta.
  let emailConsent: RegisterVerticalLeadResult["emailConsent"] = "SKIPPED";
  if (consent && email) {
    const consentPayload: Record<string, unknown> = {
      org: project.slug,
      email,
      source,
    };
    const attributionSource = input.attribution ?? input.metadata ?? {};
    for (const key of UTM_KEYS) {
      const value = attributionSource[key];
      if (typeof value === "string" && value.trim()) consentPayload[key] = value.trim();
    }

    try {
      const consentRequest = new NextRequest(`${baseUrl}/api/v1/public/email-consent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: originHeader,
          referer: input.origin || originHeader,
          ...forwardedHeaders,
        },
        body: JSON.stringify(consentPayload),
      });
      const response = await emailConsentRoute(consentRequest);
      if (response.ok) {
        const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
        emailConsent = data?.ok ? "REGISTERED" : "FAILED";
      } else {
        console.error(
          `[vertical-leads] email-consent failed (${response.status}) vertical=${input.vertical}`,
        );
        emailConsent = "FAILED";
      }
    } catch (error) {
      console.error(
        `[vertical-leads] email-consent error vertical=${input.vertical}:`,
        error instanceof Error ? error.message : error,
      );
      emailConsent = "FAILED";
    }
  }

  return {
    ok: true,
    leadId,
    alreadyRegistered: Boolean(registerData.alreadyRegistered),
    projectId: project.id,
    projectSlug: project.slug,
    emailConsent,
  };
}
