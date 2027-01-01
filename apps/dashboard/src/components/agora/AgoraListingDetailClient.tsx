'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { MarketplaceListingDto } from '@saasfly/shared/marketplace';
import { MARKETPLACE_CATEGORY_LABELS } from '@saasfly/shared/marketplace';
import { MarketplaceLeadForm } from '@/components/agora/MarketplaceLeadForm';
import { AgoraFavoriteButton } from '@/components/agora/AgoraFavoriteButton';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';

export function AgoraListingDetailClient({ listing }: { listing: MarketplaceListingDto }) {
  const { t, language } = useAgoraWeb();
  const links = listing.links;
  const externalLinks: Array<{ label: string; url: string; target: string }> = [];
  if (links.web) externalLinks.push({ label: listing.cta.label || t('Visitar portal', 'Visit portal'), url: links.web, target: 'web' });
  if (links.iosAppStore) externalLinks.push({ label: 'App Store', url: links.iosAppStore, target: 'iosAppStore' });
  if (links.googlePlay) externalLinks.push({ label: 'Google Play', url: links.googlePlay, target: 'googlePlay' });
  if (links.deepLink) externalLinks.push({ label: t('Abrir en app', 'Open in app'), url: links.deepLink, target: 'deepLink' });
  const category = MARKETPLACE_CATEGORY_LABELS[listing.category]?.[language] ?? listing.category;
  const cover = listing.coverUrl || listing.iconUrl;
  const comingSoon =
    listing.cta.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(listing.cta.label);
  const isRwa = listing.category === 'RWA_REAL_ESTATE';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <Link href="/marketplace/catalog" className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[var(--ag-muted)] hover:text-[var(--ag-text)]">
        <ArrowLeft className="h-4 w-4" /> {t('VOLVER AL CATÁLOGO', 'BACK TO CATALOG')}
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <div className="relative h-56 overflow-hidden rounded-[2.5rem] border border-[var(--ag-border)] bg-[#18181B] sm:h-72">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt={listing.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#18181B] via-[#111114] to-black px-8 text-center text-4xl font-black italic uppercase tracking-tighter text-[#36E55C]">
                {listing.title}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <span className="absolute left-5 top-5 rounded-xl bg-[#36E55C] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#052E16]">
              {category}
            </span>
          </div>

          <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-8">
            <div className="flex items-start gap-3">
              {listing.iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={listing.iconUrl} alt="" className="h-14 w-14 shrink-0 rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] object-cover" />
              ) : null}
              <div className="min-w-0">
                <h1 className="text-3xl font-black italic uppercase leading-none tracking-tighter sm:text-4xl">{listing.title}</h1>
                {listing.tagline ? <p className="mt-2 text-sm text-[var(--ag-muted)]">{listing.tagline}</p> : null}
              </div>
            </div>

            {listing.badges.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {listing.badges.map((badge) => (
                  <span key={badge} className="inline-flex items-center gap-1 rounded-lg border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-2.5 py-1 text-[8px] font-black uppercase tracking-wide text-[var(--ag-muted)]">
                    <ShieldCheck className="h-3 w-3" /> {badge}
                  </span>
                ))}
              </div>
            ) : null}

            <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-[var(--ag-text)]">{listing.description}</p>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {comingSoon ? (
                <div className="w-full rounded-2xl border border-[var(--ag-cyan-border)] bg-[var(--ag-cyan-soft)] p-4 text-xs leading-relaxed text-[var(--ag-cyan-text)]">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em]">
                    {t('PRÓXIMAMENTE EN AGORA', 'COMING SOON ON AGORA')}
                  </p>
                  <p className="mt-1">
                    {t(
                      'Aún no disponible para adquisición o acceso. Estamos preparando su membresía, accesos y credenciales verificables.',
                      'Not available for purchase or access yet. We are preparing its membership, access and verifiable credentials.',
                    )}
                  </p>
                </div>
              ) : externalLinks.length > 0 ? (
                externalLinks.map((link, index) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      index === 0
                        ? 'inline-flex items-center justify-center rounded-2xl bg-[#18181B] px-5 py-3.5 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A]'
                        : 'inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] px-5 py-3.5 text-[10px] font-black uppercase tracking-wider text-[var(--ag-text)] transition hover:border-[#18181B]'
                    }
                  >
                    {link.label}
                  </a>
                ))
              ) : (
                <span className="text-xs text-[var(--ag-muted)]">{t('Esta ficha aún no tiene enlace de acceso verificado.', 'This listing has no verified access link yet.')}</span>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ag-border)] pt-5">
              <AgoraFavoriteButton slug={listing.slug} />
              <p className="text-[10px] uppercase tracking-wide text-[var(--ag-subtle)]">
                tenant{' '}
                <Link href={`/marketplace/tenant/${listing.tenantSlug}`} className="font-mono text-[#06B6D4] underline-offset-2 hover:underline">
                  /{listing.tenantSlug}
                </Link>{' '}
                · {listing.platforms.join(' · ') || 'web'} · v{listing.version}
              </p>
            </div>
          </div>

          {isRwa ? (
            <section className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.06)] sm:p-7">
              <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[#06B6D4]">
                {t('ACTIVO REAL · RWA VERIFICADO', 'REAL-WORLD ASSET · VERIFIED RWA')}
              </p>
              <h2 className="mt-1 text-2xl font-black italic uppercase leading-none tracking-tighter">
                {t('ACCESO, TICKETS Y GOBERNANZA', 'ACCESS, TICKETS & GOVERNANCE')}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ag-muted)]">
                {t(
                  'Las funciones del protocolo legacy de S\'Narai siguen activas: obtén primero tu acceso/membresía, participa en las fases de adquisición de artefactos y entra al DAO con tu wallet conectada.',
                  'S\'Narai legacy protocol functions remain active: get your access/membership first, join the artifact acquisition phases, and enter the DAO with your wallet connected.',
                )}
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <Link
                  href={`/projects/${encodeURIComponent(listing.tenantSlug)}`}
                  className="inline-flex items-center justify-center rounded-2xl bg-[#18181B] px-4 py-3.5 text-center text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#27272A]"
                >
                  {t('1 · OBTENER ACCESO / MEMBRESÍA', '1 · GET ACCESS / MEMBERSHIP')}
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(listing.tenantSlug)}#phases-section-anchor`}
                  className="inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3.5 text-center text-[10px] font-black uppercase tracking-wider transition hover:border-[#18181B]"
                >
                  {t('2 · ADQUIRIR TICKETS / ARTEFACTOS', '2 · BUY TICKETS / ARTIFACTS')}
                </Link>
                <Link
                  href={`/projects/${encodeURIComponent(listing.tenantSlug)}/dao`}
                  className="inline-flex items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface-alt)] px-4 py-3.5 text-center text-[10px] font-black uppercase tracking-wider transition hover:border-[#18181B]"
                >
                  {t('3 · ENTRAR AL DAO', '3 · ENTER THE DAO')}
                </Link>
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-[var(--ag-subtle)]">
                {t(
                  'El acceso/membresía y las fases se gestionan en el protocolo on-chain de S\'Narai; Agora sólo enlaza y muestra la evidencia. No hay promesas de rendimiento ni precio.',
                  'Access/membership and phases are handled by S\'Narai on-chain protocol; Agora only links and shows evidence. No return or price promises.',
                )}
              </p>
            </section>
          ) : null}

          {listing.screenshots.length > 0 ? (
            <section>
              <h2 className="mb-3 text-xs font-black italic uppercase tracking-[0.16em] text-[var(--ag-muted)]">{t('CAPTURAS', 'SCREENSHOTS')}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {listing.screenshots.map((src) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt={`${listing.title} ${t('captura', 'screenshot')}`} className="w-full rounded-[2rem] border border-[var(--ag-border)]" />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="space-y-5">
          {comingSoon ? null : (
            <MarketplaceLeadForm listingSlug={listing.slug} listingTitle={listing.title} tenantSlug={listing.tenantSlug} />
          )}
          <div className="rounded-[2.5rem] border border-[var(--ag-border)] bg-[var(--ag-surface)] p-6 shadow-sm">
            <p className="text-[10px] font-black italic uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('EXPLORA MÁS', 'EXPLORE MORE')}</p>
            <div className="mt-3 flex flex-col gap-2 text-xs font-semibold">
              <Link href="/marketplace/catalog" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 hover:border-[#18181B]">{t('Catálogo completo', 'Full catalog')}</Link>
              <Link href="/marketplace/hermes" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 hover:border-[#18181B]">{t('Preguntar a Hermes', 'Ask Hermes')}</Link>
              <Link href="/marketplace/offers" className="rounded-2xl border border-[var(--ag-border)] bg-[var(--ag-surface-alt)] px-4 py-3 hover:border-[#18181B]">{t('Ofertas y evidencia', 'Offers & evidence')}</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
