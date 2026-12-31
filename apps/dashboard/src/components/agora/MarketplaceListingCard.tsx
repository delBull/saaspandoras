import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Globe, Smartphone, Send, ShieldCheck } from 'lucide-react';
import type { MarketplaceListingDto } from '@saasfly/shared';
import { MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared';

const PLATFORM_LABEL: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  web: 'Web',
  telegram: 'Telegram',
};

export function MarketplaceListingCard({ listing }: { listing: MarketplaceListingDto }) {
  const category = MARKETPLACE_CATEGORY_LABELS[listing.category]?.es ?? listing.category;
  const cover = listing.coverUrl || listing.iconUrl;
  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="group flex flex-col rounded-2xl border border-zinc-800/80 bg-zinc-950/80 overflow-hidden hover:border-emerald-500/40 transition-colors"
    >
      <div className="relative h-36 sm:h-40 w-full bg-zinc-900 overflow-hidden">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={listing.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-950 text-zinc-600 text-xs font-mono uppercase tracking-widest">
            {listing.title}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />
        <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-zinc-950/80 text-emerald-300 border border-emerald-500/30 backdrop-blur">
          {category}
        </span>
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-start gap-2.5">
          {listing.iconUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={listing.iconUrl}
              alt=""
              className="w-9 h-9 rounded-xl object-cover border border-zinc-800 bg-zinc-900 shrink-0"
            />
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-zinc-100 group-hover:text-emerald-400 transition-colors truncate">
              {listing.title}
            </h3>
            <p className="text-[11px] text-zinc-500 font-mono truncate">/{listing.tenantSlug}</p>
          </div>
        </div>

        <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
          {listing.tagline || listing.description}
        </p>

        <div className="mt-auto pt-3 border-t border-zinc-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
            {listing.platforms.includes('ios') && <Smartphone className="w-3 h-3" aria-label="iOS" />}
            {listing.platforms.includes('android') && <Smartphone className="w-3 h-3" aria-label="Android" />}
            {listing.platforms.includes('web') && <Globe className="w-3 h-3" aria-label="Web" />}
            {listing.platforms.includes('telegram') && <Send className="w-3 h-3" aria-label="Telegram" />}
            <span>{listing.platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(' · ') || 'Web'}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 group-hover:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            {listing.cta.label}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
