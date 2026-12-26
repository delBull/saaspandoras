'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { PORTAL_LOCALE_COOKIE, normalizePortalLocale, type PortalLocale } from '@/lib/i18n/portal';

interface PortalI18nContextValue {
  locale: PortalLocale;
  setLocale: (locale: PortalLocale) => void;
  /** Returns Spanish or English copy depending on the active portal locale. */
  tr: (es: string, en: string) => string;
}

const PortalI18nContext = createContext<PortalI18nContextValue>({
  locale: 'es',
  setLocale: () => undefined,
  tr: (es) => es,
});

export function PortalI18nProvider({
  locale: initialLocale,
  children,
}: {
  locale: PortalLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<PortalLocale>(normalizePortalLocale(initialLocale));

  useEffect(() => {
    try {
      document.documentElement.lang = locale === 'en' ? 'en' : 'es-MX';
    } catch {
      // ignore
    }
  }, [locale]);

  const value = useMemo<PortalI18nContextValue>(() => ({
    locale,
    setLocale: (next: PortalLocale) => {
      const normalized = normalizePortalLocale(next);
      try {
        document.cookie = `${PORTAL_LOCALE_COOKIE}=${normalized}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        // ignore cookie failure
      }
      setLocaleState(normalized);
      // Server components carry translated copy too; reload to apply everywhere.
      try {
        window.location.reload();
      } catch {
        // ignore
      }
    },
    tr: (es: string, en: string) => (locale === 'en' ? en : es),
  }), [locale]);

  return <PortalI18nContext.Provider value={value}>{children}</PortalI18nContext.Provider>;
}

export function usePortalI18n(): PortalI18nContextValue {
  return useContext(PortalI18nContext);
}

/**
 * ES/EN language switcher for portal headers/login.
 * NOTE: any new portal copy must be added with both ES and EN strings via `tr(es, en)`
 * (see docs/I18N-PORTALES.md).
 */
export function PortalLanguageToggle({ className = '' }: { className?: string }) {
  const { locale, setLocale } = usePortalI18n();
  return (
    <div className={`inline-flex items-center rounded-lg border border-white/10 bg-black/30 p-0.5 text-[11px] font-mono ${className}`} role="group" aria-label="Idioma / Language">
      <button
        type="button"
        onClick={() => locale !== 'es' && setLocale('es')}
        aria-pressed={locale === 'es'}
        className={`min-h-[28px] px-2 rounded-md transition-colors ${locale === 'es' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'}`}
      >
        ES
      </button>
      <button
        type="button"
        onClick={() => locale !== 'en' && setLocale('en')}
        aria-pressed={locale === 'en'}
        className={`min-h-[28px] px-2 rounded-md transition-colors ${locale === 'en' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'}`}
      >
        EN
      </button>
    </div>
  );
}
