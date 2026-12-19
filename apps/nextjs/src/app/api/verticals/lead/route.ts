import { NextResponse } from "next/server";
import { z } from "zod";
import { resolvePublicDashboardUrl } from "~/lib/public-dashboard-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/verticals/lead
 *
 * Intake propio de las landings de Pandora's (Hermes, Growth, RWA).
 *
 * El formulario público no conoce el dashboard ni el tenant: este proxy
 * · valida el cuerpo con Zod,
 * · fija en servidor el proyecto canónico (`pandoras`), el scope B2B y el
 *   producto de la vertical,
 * · registra el lead en `/api/v1/marketing/leads/register` (CRM & Pipelines),
 * · registra consentimiento de correo en `/api/v1/public/email-consent` para
 *   que la secuencia del tenant pueda escribir.
 *
 * El origen interno del dashboard se presenta desde el dominio de marketing
 * configurado, nunca desde un header que mande el cliente.
 */

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

const verticalSchema = z.enum(["hermes", "growth", "rwa"]);

const attributionShape = {
  gclid: z.string().trim().max(200).optional(),
  utm_source: z.string().trim().max(100).optional(),
  utm_medium: z.string().trim().max(100).optional(),
  utm_campaign: z.string().trim().max(100).optional(),
  utm_content: z.string().trim().max(100).optional(),
  utm_term: z.string().trim().max(100).optional(),
};

const leadSchema = z.object({
  vertical: verticalSchema,
  lang: z.string().trim().max(8).optional(),
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  company: z.string().trim().max(180).optional().or(z.literal("")),
  role: z.string().trim().max(80).optional().or(z.literal("")),
  interest: z.string().trim().max(120).optional().or(z.literal("")),
  message: z.string().trim().max(2000).optional().or(z.literal("")),
  consent: z.literal(true),
  landingPage: z.string().trim().max(200).optional().or(z.literal("")),
  website_url: z.string().max(200).optional().or(z.literal("")),
  formType: z.string().trim().max(60).optional().or(z.literal("")),
  assetType: z.string().trim().max(120).optional().or(z.literal("")),
  assetLocation: z.string().trim().max(180).optional().or(z.literal("")),
  origen: z.string().trim().max(80).optional().or(z.literal("")),
  ...attributionShape,
});

type Vertical = z.infer<typeof verticalSchema>;

const VERTICAL_PRODUCT: Record<Vertical, { family: string; product: string; tag: string }> = {
  hermes: { family: "GROWTH_OS", product: "HERMES", tag: "HERMES" },
  growth: { family: "GROWTH_OS", product: "GROWTH_OS", tag: "GROWTH" },
  rwa: { family: "INFRASTRUCTURE", product: "TOKENIZATION", tag: "RWA" },
};

function dashboardBaseUrl(request: Request): string {
  const host = request.headers.get("host") ?? "";
  const isStaging = host.includes("staging") || host.includes("vercel.app");
  if (isStaging) return "https://staging.dash.pandoras.finance";
  const configured = process.env.DASHBOARD_API_URL;
  if (configured && configured.trim()) return configured.trim().replace(/\/$/, "");
  return resolvePublicDashboardUrl();
}

/**
 * Origen que ve el dashboard para tolerar la llamada interna. Debe ser un
 * dominio propio: si el despliegue es un preview de Vercel se presenta el
 * dominio canónico de marketing para no caer en un 403.
 */
function internalOrigin(request: Request): string {
  const raw = request.headers.get("origin") ?? request.headers.get("referer");
  if (raw) {
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase();
      const isOwnHost =
        host === "pandoras.finance" ||
        host.endsWith(".pandoras.finance") ||
        host === "pandoras.org" ||
        host.endsWith(".pandoras.org") ||
        host === "localhost" ||
        host === "127.0.0.1";
      if (isOwnHost) {
        return parsed.origin;
      }
    } catch {
      // cae al origen canónico
    }
  }
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://pandoras.finance").replace(/\/$/, "");
}

/** Rate limit básico por IP en memoria (protege de ráfagas al formulario). */
const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 8;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
  }
  const input = parsed.data;

  // Honeypot: si viene lleno, respondemos ok sin escribir nada.
  if (input.website_url && input.website_url.trim().length > 0) {
    return NextResponse.json({ ok: true, vertical: input.vertical });
  }

  const email = input.email.toLowerCase();
  const forwardedFor = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "";
  const userAgent = request.headers.get("user-agent") ?? "";
  const vertical = input.vertical;
  const mapping = VERTICAL_PRODUCT[vertical];
  const source = `landing_${vertical}`;
  const originHeader = internalOrigin(request);
  const dashboard = dashboardBaseUrl(request);
  const landingPage = input.landingPage
    ? `${originHeader}${input.landingPage.startsWith("/") ? input.landingPage : `/${input.landingPage}`}`
    : `${originHeader}/${input.lang ?? "es"}/${vertical}`;

  // First-touch: si el body no trae UTM, se recupera de la cookie que fija el
  // formulario (30 días) para no perder la fuente original.
  let firstTouch: Record<string, string> = {};
  try {
    const cookieHeader = request.headers.get("cookie") ?? "";
    const match = cookieHeader.match(/(?:^|; )pandoras_ft=([^;]*)/);
    if (match?.[1]) {
      const parsedCookie = JSON.parse(decodeURIComponent(match[1])) as Record<string, unknown>;
      for (const key of UTM_KEYS) {
        const value = parsedCookie[key];
        if (typeof value === "string" && value.trim()) firstTouch[key] = value.trim().slice(0, 200);
      }
    }
  } catch {
    /* cookie ausente o corrupta: seguimos sin first-touch */
  }

  const attribution: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = input[key]?.trim() || firstTouch[key];
    if (value) attribution[key] = value;
  }

  const isRwaApplication = vertical === "rwa" && input.formType === "rwa_due_diligence";
  const metadata: Record<string, unknown> = {
    source,
    source_detail: isRwaApplication ? `${source}_due_diligence` : source,
    vertical,
    lang: input.lang ?? "es",
    company: input.company || undefined,
    role: input.role || undefined,
    interest: input.interest || undefined,
    message: input.message || undefined,
    landingPage,
    formType: input.formType || undefined,
    assetType: input.assetType || undefined,
    assetLocation: input.assetLocation || undefined,
    origen: input.origen || undefined,
    tags: isRwaApplication
      ? [mapping.tag, "RWA_DUE_DILIGENCE", "RWA_APPLICATION", ...(input.interest ? ["INBOUND"] : [])]
      : [mapping.tag, "LANDING", ...(input.interest ? ["INBOUND"] : [])],
    ...attribution,
  };

  const registerPayload = {
    projectId: "pandoras",
    scope: "b2b",
    consent: true,
    intent: "explore",
    email,
    name: input.name,
    phoneNumber: input.phone || undefined,
    origin: landingPage,
    productFamily: mapping.family,
    product: mapping.product,
    metadata,
  };

  let leadStatus: number;
  try {
    const response = await fetch(`${dashboard}/api/v1/marketing/leads/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: originHeader,
        ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
        ...(userAgent ? { "user-agent": userAgent } : {}),
      },
      body: JSON.stringify(registerPayload),
      cache: "no-store",
    });
    leadStatus = response.status;
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        `[verticals/lead] register failed (${response.status}) vertical=${vertical}: ${detail.slice(0, 300)}`,
      );
      return NextResponse.json({ ok: false, error: "LEAD_REGISTER_FAILED" }, { status: 502 });
    }
  } catch (error) {
    const err = error as any;
    const cause = err?.cause;
    console.error(
      `[verticals/lead] register network error vertical=${vertical}: ${JSON.stringify({
        message: err?.message ?? String(error),
        code: err?.code ?? null,
        causeMessage: cause?.message ?? null,
        causeCode: cause?.code ?? null,
        errno: cause?.errno ?? null,
        syscall: cause?.syscall ?? null,
        hostname: cause?.hostname ?? null,
        dashboardHost: (() => {
          try {
            return new URL(dashboard).hostname;
          } catch {
            return "invalid-url";
          }
        })(),
      })}`,
    );
    return NextResponse.json({ ok: false, error: "LEAD_REGISTER_UNAVAILABLE" }, { status: 502 });
  }

  // Consentimiento de correo: alimenta la secuencia del tenant. Es idempotente
  // aguas arriba; reintentamos para absorber fallos transitorios. Si aun así
  // falla, el lead ya quedó registrado y se emite una alerta estructurada.
  let emailConsent = false;
  const consentBody = JSON.stringify({
    org: "pandoras",
    email,
    source,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    gclid: attribution.gclid,
  });
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts && !emailConsent; attempt += 1) {
    try {
      const response = await fetch(`${dashboard}/api/v1/public/email-consent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: originHeader,
          referer: landingPage,
          ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
          ...(userAgent ? { "user-agent": userAgent } : {}),
        },
        body: consentBody,
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
        emailConsent = Boolean(data?.ok);
        if (!emailConsent) {
          console.error(
            `[verticals/lead][ALERT] email-consent returned ok=false vertical=${vertical} attempt=${attempt}`,
          );
        }
      } else {
        console.error(
          `[verticals/lead] email-consent failed (${response.status}) vertical=${vertical} attempt=${attempt}`,
        );
      }
    } catch (error) {
      console.error(
        `[verticals/lead] email-consent network error vertical=${vertical} attempt=${attempt}:`,
        error instanceof Error ? error.message : error,
      );
    }
    if (!emailConsent && attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, attempt * 250));
    }
  }

  if (!emailConsent) {
    console.error(
      JSON.stringify({
        tag: "verticals.lead.email_consent_failed",
        alert: true,
        vertical,
        source,
        email,
        hasUtm: Boolean(attribution.utm_source),
        at: new Date().toISOString(),
      }),
    );
  }

  return NextResponse.json({
    ok: true,
    vertical,
    leadStatus,
    emailConsent,
    emailSequencePending: !emailConsent,
  });
}
