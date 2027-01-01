'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Globe, Smartphone, Send, ShieldCheck } from 'lucide-react';
import type { MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared/marketplace';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { AgoraFavoriteButton } from '@/components/agora/AgoraFavoriteButton';

const PLATFORM_LABEL: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  web: 'Web',
  telegram: 'Telegram',
};

export function MarketplaceListingCard({ listing }: { listing: MarketplaceListingDto }) {
  const { t, language } = useAgoraWeb();
  const category = MARKETPLACE_CATEGORY_LABELS[listing.category]?.[language] ?? listing.category;
  const cover = listing.coverUrl || listing.iconUrl;
  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="group flex flex-col overflow-hidden rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] shadow-[0_18px_36px_-18px_rgba(0,0,0,0.16)] transition hover:-translate-y-0.5 hover:border-[var(--ag-border-strong)]"
    >
      <div className="relative h-40 w-full overflow-hidden bg-[var(--ag-surface-alt)] sm:h-44">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={listing.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#18181B] px-6 text-center text-2xl font-black italic uppercase tracking-tighter text-[#20F2D5]">
            {listing.title}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <span className="absolute left-3.5 top-3.5 rounded-lg bg-[#18181B] px-2.5 py-1 text-[8px] font-black uppercase tracking-wider text-[#20F2D5]">
          {category}
        </span>
        <AgoraFavoriteButton slug={listing.slug} compact />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <div className="flex items-start gap-3">
          {listing.iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={listing.iconUrl}
              alt=""
              className="h-10 w-10 shrink-0 rounded-xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <h3 className="truncate text-base font-black italic tracking-tight text-[var(--ag-text)] group-hover:text-[var(--ag-action)]">
              {listing.title}
            </h3>
            <p className="truncate font-mono text-[10px] uppercase tracking-wide text-[var(--ag-subtle)]">/{listing.tenantSlug}</p>
          </div>
        </div>

        <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ag-muted)]">
          {listing.tagline || listing.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--ag-border)] pt-3">
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--ag-subtle)]">
            {listing.platforms.includes('ios') && <Smartphone className="h-3 w-3" aria-label="iOS" />}
            {listing.platforms.includes('android') && <Smartphone className="h-3 w-3" aria-label="Android" />}
            {listing.platforms.includes('web') && <Globe className="h-3 w-3" aria-label="Web" />}
            {listing.platforms.includes('telegram') && <Send className="h-3 w-3" aria-label="Telegram" />}
            <span>{listing.platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(' · ') || 'Web'}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-black italic uppercase tracking-wide text-[var(--ag-action)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {listing.cta.label}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
