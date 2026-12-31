import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { db, marketplaceListings, eq } from '@saasfly/db-core';
import { MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared';
import { isPublicListing, toMarketplaceListingDto } from '@/lib/marketplace/listings';
import { MarketplaceLeadForm } from '@/components/agora/MarketplaceLeadForm';
import {
  MarketplaceListingTracker,
  MarketplaceTrackedLink,
} from '@/components/agora/MarketplaceListingTracker';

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

  const links = listing.links;
  const externalLinks: Array<{ label: string; url: string; target: string }> = [];
  if (links.web) externalLinks.push({ label: listing.cta.label || 'Visitar portal', url: links.web, target: 'web' });
  if (links.iosAppStore) externalLinks.push({ label: 'App Store', url: links.iosAppStore, target: 'iosAppStore' });
  if (links.googlePlay) externalLinks.push({ label: 'Google Play', url: links.googlePlay, target: 'googlePlay' });
  if (links.deepLink) externalLinks.push({ label: 'Abrir en app', url: links.deepLink, target: 'deepLink' });

  const category = MARKETPLACE_CATEGORY_LABELS[listing.category]?.es ?? listing.category;

  return (
    <div className="min-h-screen bg-[#050508] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-900/80 bg-[#050508]/90 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/marketplace" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Volver al marketplace
          </Link>
          <span className="text-xs font-bold tracking-tight">
            Agora <span className="text-zinc-500 font-normal">— By Pandora&apos;s</span>
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <MarketplaceListingTracker listingSlug={listing.slug} />
        <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950">
          <div className="relative h-44 sm:h-60 w-full bg-zinc-900">
            {(listing.coverUrl || listing.iconUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={listing.coverUrl || listing.iconUrl || ''}
                alt={listing.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-zinc-900 to-zinc-950 flex items-center justify-center text-zinc-600 text-xs font-mono uppercase tracking-widest">
                {listing.title}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent" />
          </div>

          <div className="p-5 sm:p-7">
            <div className="flex items-start gap-3">
              {listing.iconUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={listing.iconUrl}
                  alt=""
                  className="w-14 h-14 rounded-2xl object-cover border border-zinc-800 bg-zinc-900 shrink-0"
                />
              )}
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  {category}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                  {listing.title}
                </h1>
                {listing.tagline && (
                  <p className="text-sm text-zinc-400 mt-1">{listing.tagline}</p>
                )}
              </div>
            </div>

            {listing.badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-4">
                {listing.badges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-900/60"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {badge}
                  </span>
                ))}
              </div>
            )}

            <p className="text-sm text-zinc-300 leading-relaxed mt-5 whitespace-pre-line">
              {listing.description}
            </p>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
              {externalLinks.length > 0 ? (
                externalLinks.map((link, index) => (
                  <MarketplaceTrackedLink
                    key={link.url}
                    listingSlug={listing.slug}
                    target={link.target}
                    href={link.url}
                    label={link.label}
                    className={
                      index === 0
                        ? 'inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-sm font-bold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition'
                        : 'inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-emerald-500/40 transition'
                    }
                  />
                ))
              ) : (
                <span className="text-xs text-zinc-500">
                  Esta ficha aún no tiene enlace de acceso verificado.
                </span>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-900 text-[11px] text-zinc-500 flex flex-wrap gap-x-4 gap-y-1">
              <span>tenant: <span className="font-mono text-zinc-400">/{listing.tenantSlug}</span></span>
              <span>plataformas: {listing.platforms.join(' · ') || 'web'}</span>
              <span>versión de ficha: v{listing.version}</span>
            </div>
          </div>
        </div>

        {listing.screenshots.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-zinc-200 mb-3">Capturas</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {listing.screenshots.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt={`${listing.title} captura`}
                  className="rounded-2xl border border-zinc-800 w-full"
                />
              ))}
            </div>
          </section>
        )}

        <section className="mt-6">
          <MarketplaceLeadForm
            listingSlug={listing.slug}
            listingTitle={listing.title}
            tenantSlug={listing.tenantSlug}
          />
        </section>

        <div className="mt-8 text-center">
          <Link href="/marketplace" className="text-xs text-zinc-400 hover:text-emerald-400">
            Explorar más apps en Agora
          </Link>
        </div>
      </main>
    </div>
  );
}
