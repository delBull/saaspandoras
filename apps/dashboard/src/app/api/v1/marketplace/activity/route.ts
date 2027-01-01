import { NextResponse } from 'next/server';
import { db, sql } from '@saasfly/db-core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/marketplace/activity
 * Actividad pública anónima del marketplace (sin PII): eventos de fichas
 * publicadas, más recientes primero. Sólo lectura; si falla, error honesto.
 */
export async function GET() {
  try {
    const rows = (await db.execute(sql`
      SELECT e.event_type, e.listing_slug, e.channel, e.created_at, l.title
      FROM marketplace_events e
      INNER JOIN marketplace_listings l ON l.id = e.listing_id
      WHERE l.status = 'PUBLISHED'
      ORDER BY e.created_at DESC
      LIMIT 30
    `)) as unknown as Array<{
      event_type?: string;
      listing_slug?: string;
      channel?: string;
      created_at?: string | Date;
      title?: string | null;
    }>;

    const items = (Array.isArray(rows) ? rows : []).map((row) => ({
      eventType: String(row.event_type || ''),
      listingSlug: String(row.listing_slug || ''),
      title: String(row.title || row.listing_slug || ''),
      channel: String(row.channel || 'unknown'),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(String(row.created_at)).toISOString(),
    }));

    return NextResponse.json(
      { ok: true, items },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[marketplace/activity] error:', error);
    return NextResponse.json(
      { ok: false, error: 'ACTIVITY_UNAVAILABLE', message: 'No se pudo cargar la actividad pública.' },
      { status: 503 },
    );
  }
}
