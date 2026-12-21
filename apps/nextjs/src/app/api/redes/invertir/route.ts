import { NextResponse } from "next/server";
import { z } from "zod";
import { resolvePublicDashboardUrl } from "~/lib/public-dashboard-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/redes/invertir
 *
 * Intake de la landing social para personas que quieren invertir o participar.
 * Reutiliza el flujo canónico de acceso del dashboard (`/api/access-requests`):
 * ahí se registra la solicitud y el lead de plataforma con su evento de Growth.
 *
 * Sin `catch` silencioso: si el dashboard no responde 2xx, esta ruta devuelve
 * 502 y la UI muestra error; nunca marca una solicitud como recibida en falso.
 */

const UTM_KEYS = ["gclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

const attributionShape = {
  gclid: z.string().trim().max(200).optional(),
  utm_source: z.string().trim().max(100).optional(),
  utm_medium: z.string().trim().max(100).optional(),
  utm_campaign: z.string().trim().max(100).optional(),
  utm_content: z.string().trim().max(100).optional(),
  utm_term: z.string().trim().max(100).optional(),
};

const leadSchema = z.object({
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  interest: z.enum(["capital", "deals", "explore", "build"]),
  consent: z.literal(true),
  website_url: z.string().max(200).optional().or(z.literal("")),
  landingPage: z.string().trim().max(200).optional().or(z.literal("")),
  keyword: z.string().trim().max(120).optional().or(z.literal("")),
  lang: z.string().trim().max(8).optional(),
  ...attributionShape,
});

function dashboardBaseUrl(request: Request): string {
  const host = request.headers.get("host") ?? "";
  const isStaging = host.includes("staging") || host.includes("vercel.app");
  if (isStaging) return "https://staging.dash.pandoras.finance";
  const configured = process.env.DASHBOARD_API_URL;
  if (configured && configured.trim()) return configured.trim().replace(/\/$/, "");
  return resolvePublicDashboardUrl();
}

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

  if (input.website_url && input.website_url.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const attribution: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = input[key]?.trim();
    if (value) attribution[key] = value;
  }

  const landingPage =
    (input.landingPage || "/es/redes/invertir").startsWith("/")
      ? input.landingPage || "/es/redes/invertir"
      : "/es/redes/invertir";

  const metadata: Record<string, unknown> = {
    name: input.name,
    phone: input.phone || undefined,
    interest: input.interest,
    keyword: input.keyword || undefined,
    landingPage,
    lang: input.lang || "es",
    ...attribution,
  };

  try {
    const response = await fetch(`${dashboardBaseUrl(request)}/api/access-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email.toLowerCase(),
        name: input.name,
        phoneNumber: input.phone || undefined,
        intent: "invest",
        source: "redes_invertir",
        metadata,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        `[redes/invertir] access-requests failed (${response.status}): ${detail.slice(0, 300)}`,
      );
      return NextResponse.json({ ok: false, error: "LEAD_REGISTER_FAILED" }, { status: 502 });
    }

    // La solicitud ya quedó registrada. Ahora alimentamos la secuencia de
    // seguimiento con consentimiento explícito (`landing_invest` → pandoras_invest).
    // Si falla, el lead queda guardado y se reporta; no se oculta el fallo.
    let emailConsent = false;
    const consentBody = JSON.stringify({
      org: "pandoras",
      email: input.email.toLowerCase(),
      source: "landing_invest",
      keyword: input.keyword || undefined,
      ...attribution,
    });
    for (let attempt = 1; attempt <= 3 && !emailConsent; attempt += 1) {
      try {
        const consentRes = await fetch(`${dashboardBaseUrl(request)}/api/v1/public/email-consent`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: consentBody,
          cache: "no-store",
        });
        if (consentRes.ok) {
          const data = (await consentRes.json().catch(() => null)) as { ok?: boolean } | null;
          emailConsent = Boolean(data?.ok);
        }
        if (!emailConsent) {
          console.error(`[redes/invertir] email-consent failed attempt=${attempt}`);
        }
      } catch (consentErr) {
        console.error(`[redes/invertir] email-consent network error attempt=${attempt}:`, consentErr);
      }
    }

    return NextResponse.json({ ok: true, emailConsent, emailSequencePending: !emailConsent });
  } catch (error) {
    console.error("[redes/invertir] access-requests network error:", error);
    return NextResponse.json({ ok: false, error: "LEAD_REGISTER_UNAVAILABLE" }, { status: 502 });
  }
}
