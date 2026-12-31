import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, marketplaceListings, projects, marketingLeads, marketingLeadEvents, eq, and, sql } from '@saasfly/db-core';
import { isPublicListing } from '@/lib/marketplace/listings';
import {
  mergeAttribution,
  parseAttribution,
  readAttributionFromObject,
  ATTRIBUTION_COOKIE,
} from '@/lib/marketing/attribution';
import { POST as emailConsentPOST } from '@/app/api/v1/public/email-consent/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const utmField = z.string().trim().max(100).optional().or(z.literal(''));

const leadSchema = z.object({
  listingSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{0,119}$/),
  name: z.string().trim().min(1).max(180),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().trim().max(2000).optional().or(z.literal('')),
  consent: z.literal(true),
  website_url: z.string().max(200).optional().or(z.literal('')),
  landingPage: z.string().trim().max(300).optional().or(z.literal('')),
  gclid: z.string().trim().max(200).optional().or(z.literal('')),
  utm_source: utmField,
  utm_medium: utmField,
  utm_campaign: utmField,
  utm_content: utmField,
  utm_term: utmField,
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
  return entry.count > 8;
}

/**
 * POST /api/v1/marketplace/leads
 *
 * Lead consentido desde una ficha pública del marketplace (Agora).
 * - Resuelve el tenant/proyecto desde el listing publicado (nunca del body).
 * - Reutiliza `/api/v1/public/email-consent` para consentimiento + lead
 *   (idempotente por org/email) y registra el detalle del listing + atribución.
 * - No revela si el correo ya existía.
 */
export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'RATE_LIMITED' }, { status: 429 });
  }

  const parsed = leadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'INVALID_INPUT' }, { status: 400 });
  }
  const input = parsed.data;

  // Honeypot: responder ok sin escribir.
  if (input.website_url && input.website_url.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  try {
    const listingRows = await db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.slug, input.listingSlug))
      .limit(1);
    const listing = listingRows[0];
    if (!listing || !isPublicListing(listing)) {
      return NextResponse.json({ ok: false, error: 'LISTING_NOT_FOUND' }, { status: 404 });
    }

    const projectRows = await db
      .select({ id: projects.id, slug: projects.slug, isDeleted: projects.isDeleted })
      .from(projects)
      .where(eq(projects.id, listing.projectId))
      .limit(1);
    const project = projectRows[0];
    if (!project || project.isDeleted) {
      return NextResponse.json({ ok: false, error: 'TENANT_NOT_AVAILABLE' }, { status: 404 });
    }

    const email = input.email.toLowerCase();
    const attribution = mergeAttribution(
      parseAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value),
      readAttributionFromObject({
        gclid: input.gclid,
        utm_source: input.utm_source,
        utm_medium: input.utm_medium,
        utm_campaign: input.utm_campaign,
      }),
    );
    const originHeader =
      request.headers.get('origin') ||
      (request.headers.get('referer') ? new URL(request.headers.get('referer')!).origin : '') ||
      'https://app.pandoras.finance';

    // 1) Consentimiento + lead canónico vía endpoint reutilizado (idempotente).
    const consentUrl = new URL('/api/v1/public/email-consent', request.url);
    const consentReq = new NextRequest(consentUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: request.headers.get('cookie') ?? '',
        origin: originHeader,
        referer: request.headers.get('referer') ?? originHeader,
        'user-agent': request.headers.get('user-agent') ?? '',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify({
        org: listing.tenantSlug,
        email,
        source: 'marketplace',
        keyword: listing.slug,
        ...attribution,
        utm_content: input.utm_content || listing.slug,
        utm_term: input.utm_term || undefined,
      }),
    });
    let consentOk = false;
    try {
      const consentRes = await emailConsentPOST(consentReq);
      const consentBody = (await consentRes.json().catch(() => null)) as { ok?: boolean } | null;
      consentOk = consentRes.ok && Boolean(consentBody?.ok);
    } catch (err) {
      console.error('[marketplace/leads] email-consent error:', err);
    }
    if (!consentOk) {
      return NextResponse.json({ ok: false, error: 'CONSENT_UNAVAILABLE' }, { status: 502 });
    }

    // 2) Enriquecer el lead del tenant con el detalle del listing.
    const metadata: Record<string, unknown> = {
      source: 'marketplace',
      source_detail: 'marketplace_listing',
      listingId: String(listing.id),
      listingSlug: listing.slug,
      listingTitle: listing.title,
      listingCategory: listing.category,
      tenantSlug: listing.tenantSlug,
      message: input.message || undefined,
      landingPage: input.landingPage || originHeader,
      ...attribution,
      ...(input.utm_content ? { utm_content: input.utm_content } : { utm_content: listing.slug }),
      ...(input.utm_term ? { utm_term: input.utm_term } : {}),
    };

    const existingRows = await db
      .select()
      .from(marketingLeads)
      .where(
        and(
          eq(marketingLeads.projectId, project.id),
          sql`lower(${marketingLeads.email}) = ${email}`,
          eq(marketingLeads.isDeleted, false),
        ),
      )
      .limit(1);

    let leadId: string;
    if (existingRows[0]) {
      const existing = existingRows[0];
      await db
        .update(marketingLeads)
        .set({
          name: input.name || existing.name,
          phoneNumber: input.phone || existing.phoneNumber,
          consent: true,
          source: existing.source || 'marketplace',
          metadata: { ...((existing.metadata as Record<string, unknown>) || {}), ...metadata },
          updatedAt: new Date(),
        })
        .where(eq(marketingLeads.id, existing.id));
      leadId = String(existing.id);
    } else {
      const [inserted] = await db
        .insert(marketingLeads)
        .values({
          projectId: project.id,
          scope: 'b2c',
          leadType: 'marketplace_listing_lead',
          email,
          name: input.name,
          phoneNumber: input.phone || null,
          origin: input.landingPage || originHeader,
          source: 'marketplace',
          intent: 'explore',
          consent: true,
          metadata,
          productFamily: 'INFRASTRUCTURE',
          product: 'MARKETPLACE',
        })
        .returning({ id: marketingLeads.id });
      if (!inserted) throw new Error('LEAD_INSERT_FAILED');
      leadId = String(inserted.id);
    }

    await db
      .insert(marketingLeadEvents)
      .values({
        leadId,
        type: 'MARKETPLACE_LEAD',
        semanticHash: `marketplace:${listing.id}:${leadId}:${listing.slug}`,
        payload: metadata,
      })
      .onConflictDoNothing();

    return NextResponse.json({
      ok: true,
      listingSlug: listing.slug,
      tenantSlug: listing.tenantSlug,
      consent: true,
    });
  } catch (error) {
    console.error('[marketplace/leads] error:', error);
    return NextResponse.json({ ok: false, error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
