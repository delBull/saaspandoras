import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/verticals/track
 *
 * Registro server-side de vistas de landing y envíos de formulario. Valida,
 * limita por IP y reenvía al dashboard (`/api/v1/public/landing-events`) para
 * persistir en `landing_events` (sin PII). Si el dashboard no responde, deja
 * log estructurado y responde 204 igual: no bloquea la conversión.
 */
const utmSchema = z.record(z.string(), z.string().max(200)).optional();

const schema = z.object({
  event: z.enum(["landing_view", "lead_submit"]),
  vertical: z.enum(["hermes", "growth", "rwa"]),
  lang: z.string().trim().max(8).optional(),
  path: z.string().trim().max(200).optional(),
  referrer: z.string().trim().max(300).nullable().optional(),
  has_company: z.boolean().optional(),
  has_phone: z.boolean().optional(),
  utm: utmSchema,
});

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid"] as const;

const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 60;
}

function dashboardBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_DASHBOARD_URL ?? process.env.DASHBOARD_API_URL;
  if (configured) return configured.replace(/\/$/, "");
  const host = request.headers.get("host") ?? "";
  const isStaging = host.includes("staging") || host.includes("vercel.app");
  return isStaging ? "https://staging.dash.pandoras.finance" : "https://dash.pandoras.finance";
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  if (rateLimited(ip)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
  }

  const data = parsed.data;
  const referrerHost = (() => {
    if (!data.referrer) return null;
    try {
      return new URL(data.referrer).hostname;
    } catch {
      return null;
    }
  })();

  const utm: Record<string, string> = {};
  if (data.utm) {
    for (const key of UTM_KEYS) {
      const value = data.utm[key];
      if (typeof value === "string" && value.trim()) utm[key] = value.trim().slice(0, 120);
    }
  }

  const payload = {
    event: data.event,
    vertical: data.vertical,
    lang: data.lang ?? "es",
    path: data.path ?? null,
    referrer_host: referrerHost,
    has_company: data.has_company ?? null,
    has_phone: data.has_phone ?? null,
    ...utm,
  };

  let persisted = false;
  let persistError: string | null = null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${dashboardBaseUrl(request)}/api/v1/public/landing-events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });
    persisted = res.ok;
    if (!res.ok) persistError = `http_${res.status}`;
  } catch (error) {
    persisted = false;
    persistError = error instanceof Error ? `${error.name}:${error.message}`.slice(0, 160) : "fetch_error";
  } finally {
    clearTimeout(timer);
  }

  // Log estructurado de respaldo (sin PII) para Vercel logs.
  console.log(
    JSON.stringify({
      tag: "verticals.track",
      ...payload,
      persisted,
      persistError,
      at: new Date().toISOString(),
    }),
  );

  return new NextResponse(null, { status: 204 });
}
