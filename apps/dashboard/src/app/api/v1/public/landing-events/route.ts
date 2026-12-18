import { NextResponse, type NextRequest } from "next/server";
import postgres from "postgres";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/v1/public/landing-events
 *
 * Registro persistente (aditivo) de vistas de landing y envíos de formulario
 * de las landings de Pandora's. No guarda PII: sólo vertical, locale, ruta,
 * host del referrer, flags y UTM de primer toque.
 *
 * Tabla `landing_events` creada con `create table if not exists` (no toca
 * tablas existentes). El endpoint es interno (lo llama /api/verticals/track
 * desde el sitio); aun así valida con Zod y aplica rate limit por IP.
 */
const payloadSchema = z.object({
  event: z.enum(["landing_view", "lead_submit"]),
  vertical: z.enum(["hermes", "growth", "rwa"]),
  lang: z.string().trim().max(8).optional(),
  path: z.string().trim().max(200).optional(),
  referrer_host: z.string().trim().max(120).nullable().optional(),
  has_company: z.boolean().nullable().optional(),
  has_phone: z.boolean().nullable().optional(),
  utm_source: z.string().trim().max(120).optional(),
  utm_medium: z.string().trim().max(120).optional(),
  utm_campaign: z.string().trim().max(120).optional(),
  utm_content: z.string().trim().max(120).optional(),
  utm_term: z.string().trim().max(120).optional(),
  gclid: z.string().trim().max(200).optional(),
});

let client: ReturnType<typeof postgres> | null = null;
let ready: Promise<void> | null = null;

function sql() {
  if (!client) {
    const url = process.env.CONTENT_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;
    if (!url) throw new Error("NOT_CONFIGURED: falta DATABASE_URL");
    client = postgres(url, { ssl: "require", max: 1, idle_timeout: 15, onnotice: () => undefined });
  }
  return client;
}

async function ensureTable(): Promise<void> {
  if (!ready) {
    ready = sql()`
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
        ready = null;
        throw error;
      });
  }
  return ready;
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
  return entry.count > 120;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: true, throttled: true });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "INVALID_INPUT" }, { status: 400 });
  }
  const data = parsed.data;

  try {
    await ensureTable();
    const rows = await sql()`
      insert into landing_events
        (event, vertical, lang, path, referrer_host, has_company, has_phone,
         utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid)
      values (
        ${data.event}, ${data.vertical}, ${data.lang ?? null}, ${data.path ?? null},
        ${data.referrer_host ?? null}, ${data.has_company ?? null}, ${data.has_phone ?? null},
        ${data.utm_source ?? null}, ${data.utm_medium ?? null}, ${data.utm_campaign ?? null},
        ${data.utm_content ?? null}, ${data.utm_term ?? null}, ${data.gclid ?? null}
      )
      returning id
    `;
    return NextResponse.json({ ok: true, id: rows[0]?.id ?? null });
  } catch (error) {
    console.error("[landing-events] insert failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "STORAGE_ERROR" }, { status: 500 });
  }
}
