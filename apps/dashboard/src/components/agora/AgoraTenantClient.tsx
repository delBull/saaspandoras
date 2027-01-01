'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { fetchMarketplaceListings, MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared/marketplace';
import { MarketplaceListingCard } from '@/components/agora/MarketplaceListingCard';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { isComingSoonCta } from '@/components/agora/listingStatus';

export function AgoraTenantClient({ tenantSlug }: { tenantSlug: string }) {
  const { t, language } = useAgoraWeb();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMarketplaceListings()
      .then((data) => setListings((data.items || []).filter((item) => item.tenantSlug === tenantSlug)))
      .catch(() => setListings([]))
      .finally(() => setLoading(false));
  }, [tenantSlug]);

  const primary = listings[0] || null;
  const comingSoon = primary ? isComingSoonCta(primary.cta) : false;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <Link href="/marketplace/catalog" className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)] hover:text-[var(--ag-text)]">
        <ArrowLeft className="h-4 w-4" /> {t('VOLVER AL CATÁLOGO', 'BACK TO CATALOG')}
      </Link>

      {loading ? (
        <div className="mt-5 h-64 animate-pulse rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
      ) : !primary ? (
        <div className="mt-5 rounded-[2.5rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center text-sm text-[var(--ag-muted)]">
          {t('Tenant no encontrado en Agora.', 'Tenant not found on Agora.')}
        </div>
      ) : (
        <>
          <section className="mt-5 overflow-hidden rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.08)]">
            <div className="relative h-44 bg-[#18181B] sm:h-56">
              {primary.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={primary.coverUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            </div>
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  {primary.iconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={primary.iconUrl} alt="" className="h-16 w-16 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] object-cover" />
                  ) : null}
                  <div>
                    <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-action)]">
                      {MARKETPLACE_CATEGORY_LABELS[primary.category]?.[language] ?? primary.category} · /{primary.tenantSlug}
                    </p>
                    <h1 className="mt-1 text-4xl font-black italic uppercase leading-none tracking-tighter">{primary.title}</h1>
                  </div>
                </div>
                {comingSoon ? (
                  <span className="rounded-xl border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-[var(--ag-cyan-text)]">
                    {t('PRÓXIMAMENTE', 'COMING SOON')}
                  </span>
                ) : (
                  <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-emerald-700">
                    {t('DISPONIBLE', 'AVAILABLE')}
                  </span>
                )}
              </div>
              {primary.tagline ? <p className="mt-3 text-sm text-[var(--ag-muted)]">{primary.tagline}</p> : null}
              <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-[var(--ag-text)]">{primary.description}</p>
              {primary.badges.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {primary.badges.map((badge) => (
                    <span key={badge} className="inline-flex items-center gap-1 rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-muted)]">
                      <ShieldCheck className="h-3 w-3" /> {badge}
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="mt-6 flex flex-wrap gap-2">
                {primary.links.web && !comingSoon ? (
                  <a href={primary.links.web} target="_blank" rel="noopener noreferrer" className="rounded-2xl bg-[#18181B] px-5 py-3 text-[10px] font-black uppercase tracking-wider text-white">
                    {primary.cta.label}
                  </a>
                ) : null}
                <Link href={`/marketplace/${primary.slug}`} className="rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-5 py-3 text-[10px] font-black uppercase tracking-wider">
                  {t('VER FICHA PRINCIPAL', 'VIEW MAIN LISTING')}
                </Link>
              </div>
            </div>
          </section>

          {listings.length > 1 ? (
            <section className="mt-8">
              <h2 className="mb-4 text-xs font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">
                {t('OFERTAS DEL TENANT', 'TENANT OFFERS')}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {listings.map((item) => <MarketplaceListingCard key={item.id} listing={item} />)}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
