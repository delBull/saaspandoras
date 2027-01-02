'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAgoraWeb } from '@/components/agora/AgoraWebProvider';
import { tenantAcquisitionUrl, rwaApplicationUrl } from '@/lib/marketplace/funnel-links';
import { Moon, Sun } from 'lucide-react';

const NAV = [
  { href: '/marketplace', es: 'Inicio', en: 'Home' },
  { href: '/marketplace/catalog', es: 'Catálogo', en: 'Catalog' },
  { href: '/marketplace/offers', es: 'Ofertas', en: 'Offers' },
  { href: '/marketplace/daos', es: 'DAOs', en: 'DAOs' },
  { href: '/marketplace/wallet', es: 'Wallet', en: 'Wallet' },
  { href: '/marketplace/hermes', es: 'Hermes', en: 'Hermes' },
  { href: '/marketplace/notifications', es: 'Avisos', en: 'Alerts' },
  { href: '/marketplace/account', es: 'Perfil', en: 'Profile' },
];

function shortAddr(value: string | null | undefined): string {
  if (!value) return '';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function AgoraWebShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, avatarUrl, profile, authenticated, theme, toggleTheme } = useAgoraWeb();
  const wallet = profile?.walletAddress || null;
  const logoSrc = theme === 'dark' ? '/brands/agora/agora-wordmark-dark.svg' : '/brands/agora/agora-wordmark-light.svg';

  return (
    <div className={`agora-theme ${theme === 'dark' ? 'agora-dark' : ''} min-h-screen bg-[var(--ag-bg)] text-[var(--ag-text)] antialiased`}>
      <header className="sticky top-0 z-40 border-b border-[var(--ag-border)] bg-[var(--ag-bg)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/marketplace" className="flex items-center gap-3 active:scale-95 transition-transform">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover bg-[var(--ag-surface-alt)]" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#18181B] text-[#20F2D5] text-lg font-black italic">A</span>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} alt="Agora — By Pandora's" className="h-9 w-auto sm:h-10" />
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-full border border-[var(--ag-border)] bg-[var(--ag-surface)] p-1 shadow-sm" aria-label={t('Navegación Agora', 'Agora navigation')}>
            {NAV.map((item) => {
              const active = item.href === '/marketplace'
                ? pathname === '/marketplace' || pathname === '/marketplace/'
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider transition ${
                    active ? 'bg-[#18181B] text-white' : 'text-[var(--ag-muted)] hover:text-[var(--ag-text)]'
                  }`}
                >
                  {t(item.es, item.en)}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('Cambiar a modo claro', 'Switch to light mode') : t('Cambiar a modo oscuro', 'Switch to dark mode')}
              title={theme === 'dark' ? t('Modo claro', 'Light mode') : t('Modo oscuro', 'Dark mode')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--ag-border-strong)] bg-[var(--ag-surface)] text-[var(--ag-text)] transition hover:border-[var(--ag-border-strong)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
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
                    : 'border-[var(--ag-border)] bg-[var(--ag-surface)] text-[var(--ag-muted)]'
                }`}
              >
                {t(item.es, item.en)}
              </Link>
            );
          })}
        </nav>
      </header>

      <main>{children}</main>

      <footer className="mt-16 border-t border-[var(--ag-border)] bg-[var(--ag-surface)]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoSrc} alt="Agora — By Pandora's" className="h-7 w-auto" />
              <p className="text-xs leading-relaxed text-[var(--ag-muted)]">
                {t(
                  'Marketplace curado de apps, activos reales y servicios verificados del ecosistema Pandora’s.',
                  'Curated marketplace for apps, real-world assets and verified services from the Pandora’s ecosystem.',
                )}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('Explora', 'Explore')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[var(--ag-muted)]">
                <Link href="/marketplace/catalog" className="hover:text-[var(--ag-text)]">{t('Catálogo', 'Catalog')}</Link>
                <Link href="/marketplace/offers" className="hover:text-[var(--ag-text)]">{t('Ofertas', 'Offers')}</Link>
                <Link href="/marketplace/daos" className="hover:text-[var(--ag-text)]">DAOs</Link>
                <Link href="/marketplace/hermes" className="hover:text-[var(--ag-text)]">Hermes</Link>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('Tu cuenta', 'Your account')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[var(--ag-muted)]">
                <Link href="/marketplace/wallet" className="hover:text-[var(--ag-text)]">{t('Wallet y PBOX', 'Wallet & PBOX')}</Link>
                <Link href="/marketplace/account" className="hover:text-[var(--ag-text)]">{t('Perfil y preferencias', 'Profile & preferences')}</Link>
                <Link href="/marketplace/referrals" className="hover:text-[var(--ag-text)]">{t('Referir amigos', 'Refer friends')}</Link>
                <Link href="/marketplace/favorites" className="hover:text-[var(--ag-text)]">{t('Favoritos', 'Favorites')}</Link>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--ag-subtle)]">{t('Ayuda y legal', 'Help & legal')}</p>
              <div className="flex flex-col gap-1.5 text-xs text-[var(--ag-muted)]">
                <Link href="/support" className="hover:text-[var(--ag-text)]">{t('Soporte', 'Support')}</Link>
                <a href={process.env.NEXT_PUBLIC_PANDORAS_DISCORD_URL || 'https://discord.gg/mAhnd7pXZW'} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--ag-text)]">{t('Comunidad en Discord', 'Discord community')}</a>
                <Link href="/privacy" className="hover:text-[var(--ag-text)]">{t('Aviso de privacidad', 'Privacy notice')}</Link>
                <a href={tenantAcquisitionUrl({ content: 'web_footer_tenant' })} className="hover:text-[var(--ag-text)]">{t('Publicar proyecto', 'Publish project')}</a>
                <a href={rwaApplicationUrl({ content: 'web_footer_rwa' })} className="hover:text-[var(--ag-text)]">{t('Activos RWA', 'RWA assets')}</a>
              </div>
            </div>
          </div>
          <p className="mt-8 border-t border-[var(--ag-border)] pt-5 text-[10px] text-[var(--ag-subtle)]">
            Agora — By Pandora&apos;s · {t('Curaduría humana antes de publicar. PBOX es un token de utilidad, no una inversión.', 'Human curation before publishing. PBOX is a utility token, not an investment.')}
          </p>
        </div>
      </footer>
    </div>
  );
}
