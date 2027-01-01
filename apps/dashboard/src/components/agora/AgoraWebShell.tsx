'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { tenantAcquisitionUrl, rwaApplicationUrl } from '@/lib/marketplace/funnel-links';

const NAV = [
  { href: '/marketplace', es: 'Inicio', en: 'Home' },
  { href: '/marketplace/catalog', es: 'Catálogo', en: 'Catalog' },
  { href: '/marketplace/offers', es: 'Ofertas', en: 'Offers' },
  { href: '/marketplace/daos', es: 'DAOs', en: 'DAOs' },
  { href: '/marketplace/wallet', es: 'Wallet', en: 'Wallet' },
  { href: '/marketplace/hermes', es: 'Hermes', en: 'Hermes' },
  { href: '/marketplace/account', es: 'Perfil', en: 'Profile' },
];

function shortAddr(value: string | null | undefined): string {
  if (!value) return '';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function AgoraWebShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, avatarUrl, profile, authenticated } = useAgoraWeb();
  const wallet = profile?.walletAddress || null;

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-[#18181B] antialiased">
      <header className="sticky top-0 z-40 border-b border-[#F1F1F3] bg-[#FDFDFD]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/marketplace" className="flex items-center gap-3 active:scale-95 transition-transform">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover bg-[#F7F7F8]" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#18181B] text-[#36E55C] text-lg font-black italic">A</span>
            )}
            <span className="leading-none">
              <span className="block text-lg font-black italic tracking-tighter">AGORA</span>
              <span className="block text-[7px] font-black italic tracking-[0.18em] text-[#A1A1AA]">BY PANDORA&apos;S</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-full border border-[#F1F1F3] bg-white p-1 shadow-sm" aria-label={t('Navegación Agora', 'Agora navigation')}>
            {NAV.map((item) => {
              const active = item.href === '/marketplace'
                ? pathname === '/marketplace' || pathname === '/marketplace/'
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition ${
                    active ? 'bg-[#18181B] text-white' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  {t(item.es, item.en)}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/marketplace/account"
              className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#18181B] px-3.5 text-[11px] font-bold text-white transition hover:bg-[#27272A]"
            >
              <span className="hidden sm:inline">
                {authenticated ? (shortAddr(wallet) || t('Perfil', 'Profile')) : t('Entrar', 'Sign in')}
              </span>
              <span className="sm:hidden">{authenticated ? 'P' : t('Entrar', 'Sign in')}</span>
            </Link>
          </div>
        </div>

        {/* Horizontal nav for mobile/iPad when not enough width */}
        <nav className="md:hidden flex items-center gap-2 overflow-x-auto px-4 pb-3" aria-label={t('Navegación móvil', 'Mobile navigation')}>
          {NAV.map((item) => {
            const active = item.href === '/marketplace'
              ? pathname === '/marketplace' || pathname === '/marketplace/'
              : pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-[10px] font-black uppercase tracking-wide transition ${
                  active
                    ? 'border-[#18181B] bg-[#18181B] text-white'
                    : 'border-[#F1F1F3] bg-white text-[#71717A]'
                }`}
              >
                {t(item.es, item.en)}
              </Link>
            );
          })}
        </nav>
      </header>

      <main>{children}</main>

      <footer className="mt-16 border-t border-[#F1F1F3] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-2">
              <p className="text-xl font-black italic tracking-tighter">AGORA</p>
              <p className="text-xs leading-relaxed text-[#71717A]">
                {t(
                  'Marketplace curado de apps, activos reales y servicios verificados del ecosistema Pandora’s.',
                  'Curated marketplace for apps, real-world assets and verified services from the Pandora’s ecosystem.',
                )}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#A1A1AA]">{t('Explora', 'Explore')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[#71717A]">
                <Link href="/marketplace/catalog" className="hover:text-[#18181B]">{t('Catálogo', 'Catalog')}</Link>
                <Link href="/marketplace/offers" className="hover:text-[#18181B]">{t('Ofertas', 'Offers')}</Link>
                <Link href="/marketplace/daos" className="hover:text-[#18181B]">DAOs</Link>
                <Link href="/marketplace/hermes" className="hover:text-[#18181B]">Hermes</Link>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#A1A1AA]">{t('Tu cuenta', 'Your account')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[#71717A]">
                <Link href="/marketplace/wallet" className="hover:text-[#18181B]">{t('Wallet y PBOX', 'Wallet & PBOX')}</Link>
                <Link href="/marketplace/account" className="hover:text-[#18181B]">{t('Perfil y preferencias', 'Profile & preferences')}</Link>
                <Link href="/marketplace/referrals" className="hover:text-[#18181B]">{t('Referir amigos', 'Refer friends')}</Link>
                <Link href="/marketplace/favorites" className="hover:text-[#18181B]">{t('Favoritos', 'Favorites')}</Link>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#A1A1AA]">{t('Ayuda y legal', 'Help & legal')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[#71717A]">
                <Link href="/support" className="hover:text-[#18181B]">{t('Soporte', 'Support')}</Link>
                <Link href="/privacy" className="hover:text-[#18181B]">{t('Aviso de privacidad', 'Privacy notice')}</Link>
                <a href={tenantAcquisitionUrl({ content: 'web_footer_tenant' })} className="hover:text-[#18181B]">{t('Publicar proyecto', 'Publish project')}</a>
                <a href={rwaApplicationUrl({ content: 'web_footer_rwa' })} className="hover:text-[#18181B]">{t('Activos RWA', 'RWA assets')}</a>
              </div>
            </div>
          </div>
          <p className="mt-8 border-t border-[#F1F1F3] pt-5 text-[10px] text-[#A1A1AA]">
            Agora — By Pandora&apos;s · {t('Curaduría humana antes de publicar. PBOX es un token de utilidad, no una inversión.', 'Human curation before publishing. PBOX is a utility token, not an investment.')}
          </p>
        </div>
      </footer>
    </div>
  );
}
