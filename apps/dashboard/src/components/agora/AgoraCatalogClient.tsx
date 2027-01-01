'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Compass, RefreshCw, Search } from 'lucide-react';
import type { MarketplaceCategory, MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { fetchMarketplaceListings, MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared/marketplace';
import { MarketplaceListingCard } from '@/components/agora/MarketplaceListingCard';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { isComingSoonCta } from '@/components/agora/listingStatus';

type CategoryFilter = 'ALL' | MarketplaceCategory;

export function AgoraCatalogClient() {
  const { t, language } = useAgoraWeb();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [availability, setAvailability] = useState<'ALL' | 'AVAILABLE' | 'UPCOMING'>('ALL');
  const [query, setQuery] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchMarketplaceListings({ signal: controller.signal });
        setListings(Array.isArray(data.items) ? data.items : []);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setListings([]);
        setError(t('No fue posible cargar el marketplace en este momento.', 'Could not load the marketplace right now.'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [reloadKey, t]);

  const categories = useMemo(() => {
    const set = new Set<MarketplaceCategory>();
    for (const item of listings) set.add(item.category);
    return Array.from(set);
  }, [listings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      const comingSoon = isComingSoonCta(item.cta);
      if (availability === 'AVAILABLE' && comingSoon) return false;
      if (availability === 'UPCOMING' && !comingSoon) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tagline || '').toLowerCase().includes(q) ||
        item.tenantSlug.toLowerCase().includes(q)
      );
    });
  }, [listings, category, availability, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
            {t('CATÁLOGO CURADO', 'CURATED CATALOG')}
          </p>
          <h1 className="text-4xl font-black italic uppercase leading-none tracking-tighter sm:text-5xl">
            {t('EXPLORA EL ECOSISTEMA.', 'EXPLORE THE ECOSYSTEM.')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ag-muted)]">
            {t(
              'Marketplace de aplicaciones, activos reales y servicios verificados. Fichas curadas con aprobación humana.',
              'Marketplace of apps, real-world assets and verified services. Listings curated with human approval.',
            )}
          </p>
        </div>
        <Link
          href="/marketplace/favorites"
          className="self-start rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#18181B]"
        >
          ★ {t('MIS FAVORITOS', 'MY FAVORITES')}
        </Link>
      </div>

      <div className="mb-6 flex flex-col gap-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ag-subtle)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Buscar app, activo o categoría...', 'Search app, asset or category...')}
            className="w-full rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] py-3.5 pl-11 pr-4 text-sm text-[var(--ag-text)] placeholder-[#A1A1AA] outline-none focus:border-[#18181B]"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {([
            ['ALL', t('Todos', 'All')],
            ['AVAILABLE', t('Disponibles', 'Available')],
            ['UPCOMING', t('Próximamente', 'Coming soon')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setAvailability(key)}
              className={`shrink-0 rounded-xl border px-3.5 py-2 text-[10px] font-black uppercase tracking-wide transition ${
                availability === key
                  ? 'border-[var(--ag-action-solid)] bg-[var(--ag-action-solid)] text-white'
                  : 'border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-[var(--ag-border)]" />
          <button
            onClick={() => setCategory('ALL')}
            className={`shrink-0 rounded-xl border px-3.5 py-2 text-[10px] font-black uppercase tracking-wide transition ${
              category === 'ALL'
                ? 'border-[#18181B] bg-[#18181B] text-white'
                : 'border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-muted)]'
            }`}
          >
            {t('Todas', 'All')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-xl border px-3.5 py-2 text-[10px] font-black uppercase tracking-wide transition ${
                category === cat
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-muted)]'
              }`}
            >
              {MARKETPLACE_CATEGORY_LABELS[cat]?.[language] ?? cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[2rem] border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-[10px] font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('Reintentar', 'Retry')}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center">
          <Compass className="mx-auto h-7 w-7 text-[var(--ag-subtle)]" />
          <p className="mt-2 text-sm text-[var(--ag-muted)]">
            {listings.length === 0
              ? t('Aún no hay apps publicadas en el marketplace.', 'No apps published in the marketplace yet.')
              : t('No hay apps que coincidan con tu búsqueda.', 'No apps match your search.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((listing) => (
            <MarketplaceListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
