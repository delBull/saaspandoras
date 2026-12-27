import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  isKnownFunnelOrg,
  normalizeFunnelOrg,
  recordFunnelEvent,
  type FunnelEventName,
} from '@/lib/marketing/funnel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PUBLIC_EVENTS = [
  'page_view',
  'scroll_25',
  'scroll_50',
  'scroll_75',
  'scroll_100',
  'dwell_10',
  'dwell_30',
  'dwell_60',
  'dwell_120',
  'exit',
  'cta_click',
  'pdf_click',
  'whatsapp_click',
  'form_start',
  'form_submit',
] as const;

const payloadSchema = z.object({
  org: z.string().trim().min(1).max(60),
  sessionId: z.string().trim().min(4).max(80),
  event: z.enum(PUBLIC_EVENTS),
  channel: z.string().trim().max(32).optional().nullable(),
  path: z.string().trim().max(240).optional().nullable(),
  deliverableCode: z.string().trim().max(32).optional().nullable(),
  keyword: z.string().trim().max(64).optional().nullable(),
  utmSource: z.string().trim().max(120).optional().nullable(),
  utmMedium: z.string().trim().max(120).optional().nullable(),
  utmCampaign: z.string().trim().max(120).optional().nullable(),
  utmContent: z.string().trim().max(160).optional().nullable(),
  utmTerm: z.string().trim().max(120).optional().nullable(),
  durationMs: z.number().int().min(0).max(86_400_000).optional().nullable(),
  scrollPct: z.number().int().min(0).max(100).optional().nullable(),
  metadata: z.any().optional(),
});

const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  // Poda acotada: evita que un mapa en memoria crezca sin límite en la
  // instancia serverless cuando hay muchas IPs distintas.
  if (hits.size > 2000) {
    for (const [key, value] of hits) {
      if (now > value.resetAt) hits.delete(key);
    }
    if (hits.size > 4000) hits.clear();
  }
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 300;
}

/**
 * POST /api/marketing/track — beacon público del embudo de landings.
 * Sin PII: sólo sesión anónima, evento, ruta, entregable/keyword y UTMs.
 */
export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) return NextResponse.json({ ok: true, throttled: true });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'INVALID_JSON' }, { status: 400 });
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'INVALID_INPUT' }, { status: 400 });
  }
  const data = parsed.data;
  const org = normalizeFunnelOrg(data.org);
  if (!(await isKnownFunnelOrg(org))) {
    return NextResponse.json({ ok: false, error: 'UNKNOWN_ORG' }, { status: 400 });
  }

  try {
    const metadata =
      data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
        ? sanitizeMetadata(data.metadata as Record<string, unknown>)
        : {};
    await recordFunnelEvent({
      org,
      sessionId: data.sessionId,
      event: data.event as FunnelEventName,
      channel: data.channel ?? null,
      path: data.path ?? null,
      deliverableCode: data.deliverableCode ?? null,
      keyword: data.keyword ?? null,
      utmSource: data.utmSource ?? null,
      utmMedium: data.utmMedium ?? null,
      utmCampaign: data.utmCampaign ?? null,
      utmContent: data.utmContent ?? null,
      utmTerm: data.utmTerm ?? null,
      durationMs: data.durationMs ?? null,
      scrollPct: data.scrollPct ?? null,
      metadata,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[api/marketing/track]', error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: 'STORAGE_ERROR' }, { status: 500 });
  }
}

function sanitizeMetadata(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value).slice(0, 20)) {
    const cleanKey = key.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (!cleanKey) continue;
    if (typeof raw === 'string') out[cleanKey] = raw.slice(0, 160);
    else if (typeof raw === 'number' || typeof raw === 'boolean' || raw === null) out[cleanKey] = raw;
  }
  return out;
}
