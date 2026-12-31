import { NextResponse } from 'next/server';
import { db, marketplaceListings } from '@saasfly/db-core';
import { desc, eq } from '@saasfly/db-core';
import type { MarketplaceListingsResponseDto } from '@saasfly/shared';
import { isPublicListing, toMarketplaceListingDto } from '@/lib/marketplace/listings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/marketplace/listings — Agora Marketplace v1.
 * Sólo listings `PUBLISHED` (curados/aprobados por humano) y nunca tenants
 * privados/demos/tests. Fuente única para web, TMA y app nativa.
 */
export async function GET() {
  try {
    const rows = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.status, 'PUBLISHED'))
      .orderBy(desc(marketplaceListings.featured), desc(marketplaceListings.updatedAt));

    const items = rows
      .filter((row) => isPublicListing(row))
      .map((row) => toMarketplaceListingDto(row as any));

    const response: MarketplaceListingsResponseDto = {
      success: true,
      timestamp: new Date().toISOString(),
      total: items.length,
      items,
    };
    return NextResponse.json(response, {
      status: 200,
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
    });
  } catch (error) {
    console.error('[Marketplace listings] fail-closed error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'SERVICE_UNAVAILABLE',
        message: 'No fue posible consultar el marketplace en este momento.',
        timestamp: new Date().toISOString(),
        total: 0,
        items: [],
      },
      { status: 503 },
    );
  }
}
