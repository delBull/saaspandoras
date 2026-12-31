import { NextResponse } from 'next/server';
import { db, marketplaceListings } from '@saasfly/db-core';
import { eq } from '@saasfly/db-core';
import { isPublicListing, toMarketplaceListingDto } from '@/lib/marketplace/listings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/v1/marketplace/listings/[slug] — detalle público de un listing. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const safeSlug = String(slug ?? '').trim().toLowerCase();
    if (!safeSlug || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(safeSlug)) {
      return NextResponse.json({ success: false, error: 'INVALID_SLUG' }, { status: 400 });
    }
    const rows = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.slug, safeSlug))
      .limit(1);
    const row = rows[0];
    if (!row || !isPublicListing(row)) {
      return NextResponse.json({ success: false, error: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json(
      { success: true, item: toMarketplaceListingDto(row as any) },
      { status: 200, headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  } catch (error) {
    console.error('[Marketplace listing detail] fail-closed error:', error);
    return NextResponse.json({ success: false, error: 'SERVICE_UNAVAILABLE' }, { status: 503 });
  }
}
