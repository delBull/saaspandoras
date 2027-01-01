import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { db, marketplaceListings, eq } from '@saasfly/db-core';
import { isPublicListing, toMarketplaceListingDto } from '@/lib/marketplace/listings';
import { MarketplaceListingTracker } from '@/components/agora/MarketplaceListingTracker';
import { AgoraListingDetailClient } from '@/components/agora/AgoraListingDetailClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function getPublicListing(slug: string) {
  const safeSlug = String(slug ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(safeSlug)) return null;
  const rows = await db
    .select()
    .from(marketplaceListings)
    .where(eq(marketplaceListings.slug, safeSlug))
    .limit(1);
  const row = rows[0];
  if (!row || !isPublicListing(row)) return null;
  return toMarketplaceListingDto(row as any);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const listing = await getPublicListing(slug);
    if (!listing) return { title: 'Agora — By Pandora\'s' };
    return {
      title: `${listing.title} · Agora — By Pandora's`,
      description: listing.tagline || listing.description,
      openGraph: {
        title: listing.title,
        description: listing.tagline || listing.description,
        images: listing.coverUrl ? [{ url: listing.coverUrl }] : undefined,
      },
    };
  } catch {
    return { title: 'Agora — By Pandora\'s' };
  }
}

export default async function MarketplaceListingPage({ params }: PageProps) {
  const { slug } = await params;
  const listing = await getPublicListing(slug);
  if (!listing) notFound();

  return (
    <>
      <MarketplaceListingTracker listingSlug={listing.slug} />
      <AgoraListingDetailClient listing={listing} />
    </>
  );
}
