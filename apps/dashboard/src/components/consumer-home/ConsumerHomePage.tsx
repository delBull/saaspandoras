'use client';

/**
 * Agora — By Pandora's · Marketplace mobile-first.
 * Fuente única: GET /api/v1/marketplace/listings (DTO v1 curado, sólo PUBLISHED).
 * Sin fallback sintético: si la API falla se muestra error honesto.
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Compass, RefreshCw, Search, ShieldCheck, Sparkles } from 'lucide-react';
import type { MarketplaceCategory, MarketplaceListingDto } from '@saasfly/shared';
import { fetchMarketplaceListings, MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared';
import { MarketplaceListingCard } from '@/components/agora/MarketplaceListingCard';
import { rwaApplicationUrl, tenantAcquisitionUrl } from '@/lib/marketplace/funnel-links';

type CategoryFilter = 'ALL' | MarketplaceCategory;

export function ConsumerHomePage() {
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [query, setQuery] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchMarketplaceListings({ signal: controller.signal });
        setListings(Array.isArray(data.items) ? data.items : []);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setListings([]);
        setError('No fue posible cargar el marketplace en este momento.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [reloadKey]);

  const availableCategories = useMemo(() => {
    const set = new Set<MarketplaceCategory>();
    for (const item of listings) set.add(item.category);
    return Array.from(set);
  }, [listings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tagline || '').toLowerCase().includes(q) ||
        item.tenantSlug.toLowerCase().includes(q)
      );
    });
  }, [listings, category, query]);

  const featured = filtered.find((item) => item.featured) ?? filtered[0] ?? null;
  const rest = featured ? filtered.filter((item) => item.id !== featured.id) : filtered;

  return (
    <div className="min-h-screen bg-[#050508] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-900/80 bg-[#050508]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-black text-xs">
              A
            </span>
            <span className="text-sm font-bold tracking-tight">
              Agora <span className="text-zinc-500 font-normal">— By Pandora&apos;s</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/pbox"
              className="text-[11px] font-semibold text-zinc-300 hover:text-emerald-300"
            >
              Mi PBOX
            </Link>
            <a
              href={tenantAcquisitionUrl({ content: 'header_cta' })}
              className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200"
            >
              Publica tu proyecto
            </a>
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Apps y activos curados
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-20">
        <section className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Descubre el ecosistema
          </h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl leading-relaxed">
            Marketplace de aplicaciones, activos reales y servicios verificados de Pandora&apos;s. Fichas curadas
            con aprobación humana.
          </p>
        </section>

        <section className="flex flex-col gap-3 mb-6">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar app, activo o categoría..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setCategory('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                category === 'ALL'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
              }`}
            >
              Todas
            </button>
            {availableCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  category === cat
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {MARKETPLACE_CATEGORY_LABELS[cat]?.es ?? cat}
              </button>
            ))}
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Cargando">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-zinc-900/60 border border-zinc-800/80 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-900/40 bg-red-950/20 p-6 text-center">
            <p className="text-sm font-semibold text-red-300">{error}</p>
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reintentar
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center">
            <Compass className="w-7 h-7 text-zinc-600 mx-auto" />
            <p className="text-sm text-zinc-300 mt-2">
              {listings.length === 0
                ? 'Aún no hay apps publicadas en el marketplace.'
                : 'No hay apps que coincidan con tu búsqueda.'}
            </p>
          </div>
        ) : (
          <>
            {featured && (
              <section className="mb-6">
                <Link
                  href={`/marketplace/${featured.slug}`}
                  className="relative block rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 group"
                >
                  <div className="relative h-48 sm:h-64 w-full bg-zinc-900">
                    {(featured.coverUrl || featured.iconUrl) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={featured.coverUrl || featured.iconUrl || ''}
                        alt={featured.title}
                        className="h-full w-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-emerald-950/40 to-zinc-950" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <Sparkles className="w-3 h-3" />
                        Destacado
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-2">{featured.title}</h2>
                      <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-xl line-clamp-2">
                        {featured.tagline || featured.description}
                      </p>
                      <span className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-zinc-950">
                        {featured.cta.label}
                      </span>
                    </div>
                  </div>
                </Link>
              </section>
            )}

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rest.map((listing) => (
                <MarketplaceListingCard key={listing.id} listing={listing} />
              ))}
            </section>
          </>
        )}

        <section className="mt-12 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5 sm:p-6">
          <h2 className="text-base sm:text-lg font-bold text-white">¿Tienes una app o un proyecto?</h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-2xl leading-relaxed">
            Publica tu ficha en Agora o aplica al proceso de due diligence. Los proyectos seleccionados se
            integran con Hermes y Growth OS y pasan por curación humana antes de publicarse.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
            <a
              href={tenantAcquisitionUrl({ content: 'home_tenant_cta' })}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition"
            >
              Publicar mi proyecto o app
            </a>
            <a
              href={rwaApplicationUrl({ content: 'home_rwa_cta' })}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-emerald-500/40 transition"
            >
              Activos RWA: aplicar a due diligence
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
