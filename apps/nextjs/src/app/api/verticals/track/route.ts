import { NextResponse } from "next/server";
import postgres from "postgres";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/verticals/track
 *
 * Registro server-side de vistas de landing y envíos de formulario. Valida,
 * limita por IP y persiste en `landing_events` (misma DB que el dashboard,
 * aditiva, sin PII). Si la DB no responde, deja log estructurado y responde
 * 204 igual: no bloquea la conversión.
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

let client: ReturnType<typeof postgres> | null = null;
let tableReady: Promise<void> | null = null;

function sql() {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 15, onnotice: () => undefined });
  }
  return client;
}

async function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = sql()`
      create table if not exists landing_events (
        id bigserial primary key,
        event text not null check (event in ('landing_view','lead_submit')),
        vertical text not null check (vertical in ('hermes','growth','rwa')),
        lang text,
        path text,
        referrer_host text,
        has_company boolean,
        has_phone boolean,
        utm_source text,
        utm_medium text,
        utm_campaign text,
        utm_content text,
        utm_term text,
        gclid text,
        created_at timestamptz not null default now()
      )
    `
      .then(() => sql()`create index if not exists landing_events_created_idx on landing_events (created_at desc)`)
      .then(() => sql()`create index if not exists landing_events_vertical_idx on landing_events (vertical, event, created_at desc)`)
      .then(() => undefined)
      .catch((error: unknown) => {
        tableReady = null;
        throw error;
      });
  }
  return tableReady;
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
  return entry.count > 60;
}

function cleanUtm(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : null;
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

  const utmSource = cleanUtm(data.utm?.utm_source);
  const utmMedium = cleanUtm(data.utm?.utm_medium);
  const utmCampaign = cleanUtm(data.utm?.utm_campaign);
  const utmContent = cleanUtm(data.utm?.utm_content);
  const utmTerm = cleanUtm(data.utm?.utm_term);
  const gclid = cleanUtm(data.utm?.gclid);
  const lang = data.lang ?? "es";
  const path = data.path ?? null;
  const hasCompany = data.has_company ?? null;
  const hasPhone = data.has_phone ?? null;

  let persisted = false;
  let persistError: string | null = null;
  try {
    await ensureTable();
    await sql()`
      insert into landing_events
        (event, vertical, lang, path, referrer_host, has_company, has_phone,
         utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid)
      values (
        ${data.event}, ${data.vertical}, ${lang}, ${path},
        ${referrerHost}, ${hasCompany}, ${hasPhone},
        ${utmSource}, ${utmMedium}, ${utmCampaign},
        ${utmContent}, ${utmTerm}, ${gclid}
      )
    `;
    persisted = true;
  } catch (error) {
    persisted = false;
    persistError = error instanceof Error ? `${error.name}:${error.message}`.slice(0, 160) : "storage_error";
  }

  // Log de respaldo (sin PII) para Vercel logs.
  console.log(
    JSON.stringify({
      tag: "verticals.track",
      event: data.event,
      vertical: data.vertical,
      lang,
      path,
      referrerHost,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      persisted,
      persistError,
      at: new Date().toISOString(),
    }),
  );

  return new NextResponse(null, { status: 204 });
}
