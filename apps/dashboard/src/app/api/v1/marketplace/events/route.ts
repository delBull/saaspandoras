import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, marketplaceListings, marketplaceEvents, eq } from '@saasfly/db-core';
import { isPublicListing } from '@/lib/marketplace/listings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const utmField = z.string().trim().max(100).optional().or(z.literal(''));

const eventSchema = z.object({
  listingSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{0,119}$/),
  eventType: z.enum(['view', 'click', 'lead']),
  channel: z.enum(['web', 'mobile', 'tma', 'unknown']).optional(),
  target: z.string().trim().max(120).optional().or(z.literal('')),
  path: z.string().trim().max(300).optional().or(z.literal('')),
  utm_source: utmField,
  utm_medium: utmField,
  utm_campaign: utmField,
  utm_content: utmField,
});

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

/**
 * POST /api/v1/marketplace/events — analítica anónima del marketplace
 * (view / click / lead). Sin PII. Sólo listings PUBLISHED curados.
 */
export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'RATE_LIMITED' }, { status: 429 });
  }

  const parsed = eventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'INVALID_INPUT' }, { status: 400 });
  }
  const input = parsed.data;

  try {
    const rows = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.slug, input.listingSlug))
      .limit(1);
    const listing = rows[0];
    if (!listing || !isPublicListing(listing)) {
      return NextResponse.json({ ok: false, error: 'LISTING_NOT_FOUND' }, { status: 404 });
    }

    await db.insert(marketplaceEvents).values({
      listingId: listing.id,
      listingSlug: listing.slug,
      eventType: input.eventType,
      channel: input.channel || 'web',
      target: input.target || null,
      path: input.path || null,
      utmSource: input.utm_source || null,
      utmMedium: input.utm_medium || null,
      utmCampaign: input.utm_campaign || null,
      utmContent: input.utm_content || null,
    });

    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (error) {
    console.error('[Marketplace events] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
