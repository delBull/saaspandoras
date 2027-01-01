'use client';

/**
 * Agora — By Pandora's · Marketplace web/iPad (light premium, sincronizado con app nativa).
 * Fuente única: GET /api/v1/marketplace/listings (DTO v1 curado, sólo PUBLISHED).
 * Sin fallback sintético: si la API falla se muestra error honesto.
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Compass,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Vote,
  Wallet,
  User,
} from 'lucide-react';
import type { MarketplaceCategory, MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { fetchMarketplaceListings, MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared/marketplace';
import { MarketplaceListingCard } from '@/components/agora/MarketplaceListingCard';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { isComingSoonCta } from '@/components/agora/listingStatus';
import { rwaApplicationUrl, tenantAcquisitionUrl } from '@/lib/marketplace/funnel-links';

export function ConsumerHomePage() {
  const { t, language, formatPrice } = useAgoraWeb();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
        setError(t('No fue posible cargar el marketplace en este momento.', 'Could not load the marketplace right now.'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [reloadKey, t]);

  const featured = useMemo(() => listings.find((item) => item.featured) ?? listings[0] ?? null, [listings]);
  const availableListings = useMemo(() => listings.filter((item) => !isComingSoonCta(item.cta)), [listings]);
  const upcomingListings = useMemo(() => listings.filter((item) => isComingSoonCta(item.cta)), [listings]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="flex flex-col gap-6 pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-4">
          <p className="flex items-center gap-2 text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ag-action-solid)]" />
            {t('MARKETPLACE CURADO', 'CURATED MARKETPLACE')}
          </p>
          <h1 className="text-4xl font-black italic uppercase leading-[0.95] tracking-tighter sm:text-5xl lg:text-6xl">
            {t('DESCUBRE,', 'DISCOVER,')}
            <br />
            {t('PARTICIPA', 'JOIN IN')}
            <br />
            {t('Y CRECE.', 'AND GROW.')}
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[var(--ag-muted)]">
            {t(
              'Apps, activos reales y servicios verificados. Todo desde tu cuenta Agora.',
              'Curated apps, real-world assets and verified services. All from your Agora account.',
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/marketplace/catalog"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#18181B] px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.16em] text-white transition hover:bg-[#27272A]"
          >
            {t('EXPLORAR CATÁLOGO', 'EXPLORE CATALOG')}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/marketplace/wallet"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.14em] text-[var(--ag-text)] transition hover:border-[#18181B]"
          >
            <Wallet className="h-3.5 w-3.5" />
            {t('MI WALLET / PBOX', 'MY WALLET / PBOX')}
          </Link>
        </div>
      </section>

      {error ? (
        <div className="mb-8 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <span>{error}</span>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-3 py-1.5 text-[10px] font-bold text-white"
          >
            <RefreshCw className="h-3 w-3" />
            {t('Reintentar', 'Retry')}
          </button>
        </div>
      ) : null}

      {/* Featured + quick access */}
      <section className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <Link
          href={featured ? `/marketplace/${featured.slug}` : '/marketplace/catalog'}
          className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[2.5rem] bg-[#18181B] p-6 text-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.18)] sm:min-h-[340px] sm:p-8"
        >
          {featured?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={featured.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45 transition-transform duration-700 group-hover:scale-105" />
          ) : (
            <>
              <span className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[#20F2D5]/20 blur-2xl" />
              <span className="absolute -bottom-20 -right-10 h-60 w-60 rounded-full bg-[#5B5BFF]/20 blur-2xl" />
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/40 to-transparent" />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <span className="rounded-xl bg-[#20F2D5] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#04302E]">
              {featured
                ? MARKETPLACE_CATEGORY_LABELS[featured.category]?.[language] ?? featured.category
                : t('DESTACADO', 'FEATURED')}
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <div className="relative z-10 space-y-2">
            <h2 className="text-3xl font-black italic uppercase leading-none tracking-tighter sm:text-4xl">
              {featured ? featured.title : t('APPS Y PROYECTOS CURADOS', 'CURATED APPS & PROJECTS')}
            </h2>
            <p className="max-w-lg text-xs leading-relaxed text-white/75 sm:text-sm">
              {featured
                ? featured.tagline || featured.description
                : t(
                    'Explora el catálogo de Agora y encuentra tu próxima oportunidad.',
                    'Explore the Agora catalog and find your next opportunity.',
                  )}
            </p>
            <p className="pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--ag-action)]">
              {(featured ? featured.cta.label : t('Explorar catálogo', 'Explore catalog')).toUpperCase()}
            </p>
          </div>
        </Link>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
          <QuickCard href="/marketplace/catalog" icon={<LayoutGrid className="h-5 w-5" />} title={t('Catálogo', 'Catalog')} sub={t(`${listings.length} ${listings.length === 1 ? 'ficha' : 'fichas'}`, `${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}`)} />
          <QuickCard href="/marketplace/offers" icon={<Tag className="h-5 w-5" />} title={t('Ofertas', 'Offers')} sub={t('RWA, SaaS y servicios', 'RWA, SaaS & services')} />
          <QuickCard href="/marketplace/daos" icon={<Vote className="h-5 w-5" />} title="DAOs" sub={t('Gobernanza on-chain', 'On-chain governance')} />
          <QuickCard href="/marketplace/wallet" icon={<Wallet className="h-5 w-5" />} title="Wallet / PBOX" sub={t('Tu saldo y reclamos', 'Your balance & claims')} />
          <QuickCard href="/marketplace/hermes" icon={<Sparkles className="h-5 w-5" />} title="Hermes" sub={t('Guía de sólo lectura', 'Read-only guide')} />
          <QuickCard href="/marketplace/account" icon={<User className="h-5 w-5" />} title={t('Perfil', 'Profile')} sub={t('Avatar, idioma y moneda', 'Avatar, language & currency')} />
        </div>
      </section>

      {/* Hermes banner */}
      <section className="mt-6">
        <Link
          href="/marketplace/hermes"
          className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-[2.5rem] bg-[#18181B] p-6 text-white transition hover:bg-[#202024] sm:flex-row sm:items-center sm:p-7"
        >
          <span className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[#5B5BFF]/20 blur-2xl" />
          <div className="relative flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brands/agora/agora-mascot.png" alt="" className="h-14 w-14 shrink-0 object-contain" />
            <div>
              <p className="text-xl font-black italic tracking-tight">HERMES</p>
              <p className="text-xs text-zinc-400">
                {t(
                  'Tu guía sobre tenants, ofertas, DAOs y PBOX. Sólo lectura.',
                  'Your guide to tenants, offers, DAOs and PBOX. Read-only.',
                )}
              </p>
            </div>
          </div>
          <span className="relative inline-flex items-center gap-1.5 self-start text-[10px] font-black uppercase tracking-[0.16em] text-[var(--ag-action)] sm:self-auto">
            {t('PREGUNTAR A HERMES', 'ASK HERMES')}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </section>

      {/* Listings */}
      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
              {t('TENANTS Y OFERTAS', 'TENANTS & OFFERS')}
            </p>
            <h2 className="mt-1 text-2xl font-black italic uppercase tracking-tighter">
              {t('EL ECOSISTEMA', 'THE ECOSYSTEM')}
            </h2>
          </div>
          <Link href="/marketplace/catalog" className="text-[10px] font-black italic uppercase tracking-wider text-[var(--ag-action)]">
            {t('VER TODO', 'VIEW ALL')}
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t('Cargando', 'Loading')}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-[2rem] border border-[var(--ag-border)] bg-[var(--ag-surface)]" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-10 text-center">
            <Compass className="mx-auto h-7 w-7 text-[var(--ag-subtle)]" />
            <p className="mt-2 text-sm text-[var(--ag-muted)]">
              {t('Aún no hay apps publicadas en el marketplace.', 'No apps published in the marketplace yet.')}
            </p>
          </div>
        ) : (
          <>
            {availableListings.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {availableListings.map((listing) => (
                  <MarketplaceListingCard key={listing.id} listing={listing} />
                ))}
              </div>
            ) : (
              <div className="rounded-[2rem] border border-dashed border-[var(--ag-border-strong)] p-8 text-center text-sm text-[var(--ag-muted)]">
                {t('Aún no hay ofertas disponibles.', 'No offers available yet.')}
              </div>
            )}
            {upcomingListings.length > 0 ? (
              <div className="mt-10">
                <div className="mb-4 px-1">
                  <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-action)]">
                    {t('PRÓXIMOS LANZAMIENTOS', 'UPCOMING LAUNCHES')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ag-muted)]">
                    {t(
                      'Fichas aprobadas por curaduría que aún no liberan acceso ni adquisición.',
                      'Curated listings that have not opened access or purchase yet.',
                    )}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {upcomingListings.map((listing) => (
                    <MarketplaceListingCard key={listing.id} listing={listing} />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* How it works + builders */}
      <section className="mt-14 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-8">
          <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-subtle)]">
            {t('CÓMO FUNCIONA', 'HOW IT WORKS')}
          </p>
          <div className="mt-5 space-y-5">
            <Step n="1" title={t('EXPLORA', 'EXPLORE')} text={t('Revisa tenants, ofertas y evidencia verificada.', 'Browse tenants, offers and verified evidence.')} />
            <Step n="2" title={t('CONECTA', 'CONNECT')} text={t('Entra con correo, Apple o Google; tu wallet se crea sin frases semilla.', 'Sign in with email, Apple or Google; your wallet is created without seed phrases.')} />
            <Step n="3" title={t('PARTICIPA', 'PARTICIPATE')} text={t('Solicita información, reclama PBOX y participa en la gobernanza.', 'Request information, claim PBOX and take part in governance.')} />
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-8">
          <div className="space-y-2">
            <p className="text-[10px] font-black italic uppercase tracking-[0.18em] text-[var(--ag-action)]">{t('PARA BUILDERS', 'FOR BUILDERS')}</p>
            <h3 className="text-2xl font-black italic uppercase leading-none tracking-tighter">
              {t('¿TIENES UNA APP O UN PROYECTO?', 'HAVE AN APP OR A PROJECT?')}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--ag-muted)]">
              {t(
                'Publica tu ficha en Agora o aplica al proceso de due diligence. La curación es humana antes de publicar.',
                'Publish your listing on Agora or apply to the due diligence process. Curation is human before publishing.',
              )}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <a
              href={tenantAcquisitionUrl({ content: 'home_tenant_cta' })}
              className="inline-flex items-center justify-center rounded-2xl bg-[#18181B] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A]"
            >
              {t('PUBLICAR MI PROYECTO O APP', 'PUBLISH MY PROJECT OR APP')}
            </a>
            <a
              href={rwaApplicationUrl({ content: 'home_rwa_cta' })}
              className="inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#18181B]"
            >
              {t('ACTIVOS RWA: DUE DILIGENCE', 'RWA ASSETS: DUE DILIGENCE')}
            </a>
            <p className="pt-1 text-center text-[10px] text-[var(--ag-subtle)]">
              <ShieldCheck className="mr-1 inline h-3 w-3" />
              {t('Evidencia antes que promesa.', 'Evidence before promise.')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function QuickCard({
  href,
  icon,
  title,
  sub,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-3 rounded-[1.75rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-5 shadow-[0_12px_28px_-16px_rgba(0,0,0,0.12)] transition hover:-translate-y-0.5 hover:border-[var(--ag-border-strong)]"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] text-[var(--ag-text)]">
        {icon}
      </span>
      <span>
        <span className="block text-sm font-black italic uppercase tracking-tight">{title}</span>
        <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-[var(--ag-subtle)]">{sub}</span>
      </span>
    </Link>
  );
}

function Step({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#18181B] text-xs font-black italic text-white">{n}</span>
      <div>
        <p className="text-xs font-black italic uppercase tracking-wide">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--ag-muted)]">{text}</p>
      </div>
    </div>
  );
}
