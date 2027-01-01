'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type WebLanguage = 'es' | 'en';

export interface WebPreferences {
  emailRecoveryEnabled: boolean;
  usernamePrivate: boolean;
  defaultCurrency: string;
  language: WebLanguage;
  marketingConsent: boolean;
  analyticsConsent: boolean;
}

const DEFAULT_PREFS: WebPreferences = {
  emailRecoveryEnabled: false,
  usernamePrivate: false,
  defaultCurrency: 'MXN',
  language: 'es',
  marketingConsent: false,
  analyticsConsent: false,
};

const PREFS_KEY = 'agora.web.prefs.v1';

interface WebProfile {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  walletAddress: string | null;
  username?: string | null;
}

interface AgoraWebContextValue {
  language: WebLanguage;
  t: (es: string, en: string) => string;
  preferences: WebPreferences;
  updatePreferences: (patch: Partial<WebPreferences>) => Promise<void>;
  preferencesError: string | null;
  profile: WebProfile | null;
  authenticated: boolean;
  avatarUrl: string | null;
  rates: Record<string, number> | null;
  ratesError: string | null;
  currencyOptions: Array<{ code: string; label: string }>;
  formatPrice: (pricing: {
    amount: number | null;
    currency: string;
    formatted: string;
    isCustomQuote?: boolean;
  } | null | undefined) => string;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshProfile: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const AgoraWebContext = createContext<AgoraWebContextValue | undefined>(undefined);

const CURRENCY_NAMES: Record<string, { es: string; en: string }> = {
  USD: { es: 'Dólar estadounidense', en: 'US Dollar' },
  MXN: { es: 'Peso mexicano', en: 'Mexican Peso' },
  EUR: { es: 'Euro', en: 'Euro' },
  GBP: { es: 'Libra esterlina', en: 'British Pound' },
  CAD: { es: 'Dólar canadiense', en: 'Canadian Dollar' },
  JPY: { es: 'Yen japonés', en: 'Japanese Yen' },
  CHF: { es: 'Franco suizo', en: 'Swiss Franc' },
  BRL: { es: 'Real brasileño', en: 'Brazilian Real' },
  ARS: { es: 'Peso argentino', en: 'Argentine Peso' },
  COP: { es: 'Peso colombiano', en: 'Colombian Peso' },
  CLP: { es: 'Peso chileno', en: 'Chilean Peso' },
  PEN: { es: 'Sol peruano', en: 'Peruvian Sol' },
};
const PRIORITY = ['MXN', 'USD', 'EUR', 'GBP', 'CAD', 'COP', 'ARS', 'BRL', 'CLP', 'PEN', 'JPY', 'CHF'];
const FALLBACK = ['MXN', 'USD', 'EUR', 'GBP', 'CAD', 'COP', 'ARS', 'BRL', 'CLP', 'PEN'];

function normalizeImageUrl(image: string | null | undefined): string | null {
  if (!image) return null;
  if (image.startsWith('http://') || image.startsWith('https://')) return image;
  if (image.startsWith('/')) return image;
  return null;
}

function sanitizePrefs(raw: Partial<WebPreferences> | null | undefined): WebPreferences {
  return {
    emailRecoveryEnabled: raw?.emailRecoveryEnabled === true,
    usernamePrivate: raw?.usernamePrivate === true,
    defaultCurrency:
      typeof raw?.defaultCurrency === 'string' && /^[A-Z]{3}$/.test(raw.defaultCurrency)
        ? raw.defaultCurrency
        : 'MXN',
    language: raw?.language === 'en' ? 'en' : 'es',
    marketingConsent: raw?.marketingConsent === true,
    analyticsConsent: raw?.analyticsConsent === true,
  };
}

function currencyName(code: string, language: WebLanguage): string {
  return CURRENCY_NAMES[code]?.[language] || code;
}

function formatConvertedPrice(
  pricing: { amount: number | null; currency: string; formatted: string; isCustomQuote?: boolean } | null | undefined,
  targetCurrency: string,
  language: WebLanguage,
  rates: Record<string, number> | null,
): string {
  if (!pricing) return '—';
  const localize = (text: string) => {
    const t = text.trim();
    if (language === 'en') {
      if (/^gratuito$/i.test(t)) return 'Free';
      if (/^cotizaci[oó]n\s*\/\s*consulta$/i.test(t)) return 'Custom quote';
    } else {
      if (/^free$/i.test(t)) return 'Gratuito';
      if (/^custom quote$/i.test(t)) return 'Cotización / Consulta';
    }
    return text;
  };
  if (pricing.isCustomQuote) return language === 'en' ? 'Custom quote' : 'Cotización / Consulta';
  if (
    pricing.amount === null ||
    pricing.amount === undefined ||
    !Number.isFinite(pricing.amount) ||
    pricing.amount <= 0
  ) {
    return localize(pricing.formatted);
  }
  const from = (pricing.currency || 'USD').toUpperCase();
  const to = (targetCurrency || 'USD').toUpperCase();
  const fromRate = rates?.[from];
  const toRate = rates?.[to];
  if (!fromRate || !toRate) return localize(pricing.formatted);
  const amountUsd = from === 'USD' ? pricing.amount : pricing.amount / fromRate;
  const converted = amountUsd * toRate;
  if (!Number.isFinite(converted)) return localize(pricing.formatted);
  try {
    return new Intl.NumberFormat(language === 'en' ? 'en-US' : 'es-MX', {
      style: 'currency',
      currency: to,
      minimumFractionDigits: 2,
      maximumFractionDigits: converted > 0 && converted < 1 ? 4 : 2,
    }).format(converted);
  } catch {
    return localize(pricing.formatted);
  }
}

export function AgoraWebProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<WebPreferences>(DEFAULT_PREFS);
  const [preferencesError, setPreferencesError] = useState<string | null>(null);
  const [profile, setProfile] = useState<WebProfile | null>(null);
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) setPreferences(sanitizePrefs(JSON.parse(raw)));
      const urlTheme = new URLSearchParams(window.location.search).get('theme');
      if (urlTheme === 'dark' || urlTheme === 'light') {
        setTheme(urlTheme);
        localStorage.setItem('agora.web.theme', urlTheme);
      } else {
        const savedTheme = localStorage.getItem('agora.web.theme');
        if (savedTheme === 'dark' || savedTheme === 'light') setTheme(savedTheme);
      }
    } catch {
      // localStorage no disponible
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('agora.web.theme', next);
      } catch {
        // noop
      }
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const data = (await res.json().catch(() => null)) as
        | { hasSession?: boolean; id?: string; name?: string | null; email?: string | null; image?: string | null; walletAddress?: string | null; address?: string | null }
        | null;
      if (!data?.hasSession) {
        setProfile(null);
        return;
      }
      setProfile({
        id: String(data.id || ''),
        name: data.name ?? null,
        email: data.email ?? null,
        image: normalizeImageUrl(data.image),
        walletAddress: data.walletAddress || data.address || null,
      });
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/me/profile/preferences', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as { ok?: boolean; preferences?: Partial<WebPreferences> } | null;
      if (data?.ok && data.preferences) {
        const next = sanitizePrefs(data.preferences);
        setPreferences(next);
        try {
          localStorage.setItem(PREFS_KEY, JSON.stringify(next));
        } catch {
          // noop
        }
      }
    } catch {
      // mantiene preferencias locales
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
    void refreshPreferences();
    let active = true;
    fetch('/api/v1/fx/rates', { cache: 'force-cache' })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as { ok?: boolean; rates?: Record<string, number> } | null;
        if (!res.ok || !data?.ok || !data.rates) throw new Error('FX');
        const sanitized: Record<string, number> = {};
        for (const [code, value] of Object.entries(data.rates)) {
          const n = Number(value);
          if (/^[A-Z]{3}$/.test(code) && Number.isFinite(n) && n > 0) sanitized[code] = n;
        }
        if (active) setRates(sanitized);
      })
      .catch(() => {
        if (active) setRatesError('FX_UNAVAILABLE');
      });
    return () => {
      active = false;
    };
  }, [refreshProfile, refreshPreferences]);

  const updatePreferences = useCallback(async (patch: Partial<WebPreferences>) => {
    setPreferences((prev) => {
      const next = sanitizePrefs({ ...prev, ...patch });
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // noop
      }
      return next;
    });
    setPreferencesError(null);
    try {
      const res = await fetch('/api/v1/me/profile/preferences', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.status === 401) return;
      const data = (await res.json().catch(() => null)) as { ok?: boolean; preferences?: Partial<WebPreferences>; message?: string } | null;
      if (!res.ok || !data?.ok || !data.preferences) {
        throw new Error(data?.message || 'No se pudieron sincronizar tus preferencias.');
      }
      const next = sanitizePrefs(data.preferences);
      setPreferences(next);
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // noop
      }
    } catch (err) {
      setPreferencesError(err instanceof Error ? err.message : 'No se pudieron sincronizar tus preferencias.');
    }
  }, []);

  const language = preferences.language;
  const t = useCallback((es: string, en: string) => (language === 'en' ? en : es), [language]);
  const currencyOptions = useMemo(() => {
    const available = rates ? Object.keys(rates) : FALLBACK;
    const withUsd = available.includes('USD') ? available : [...available, 'USD'];
    const priority = PRIORITY.filter((code) => withUsd.includes(code));
    const rest = withUsd
      .filter((code) => !priority.includes(code))
      .sort((a, b) => currencyName(a, language).localeCompare(currencyName(b, language)));
    return [...priority, ...rest].map((code) => ({
      code,
      label: `${code} · ${currencyName(code, language)}`,
    }));
  }, [rates, language]);

  const formatPrice = useCallback(
    (pricing: Parameters<typeof formatConvertedPrice>[0]) =>
      formatConvertedPrice(pricing, preferences.defaultCurrency, language, rates),
    [preferences.defaultCurrency, language, rates],
  );

  const value = useMemo<AgoraWebContextValue>(
    () => ({
      language,
      t,
      preferences,
      updatePreferences,
      preferencesError,
      profile,
      authenticated: Boolean(profile),
      avatarUrl: profile?.image || null,
      rates,
      ratesError,
      currencyOptions,
      formatPrice,
      theme,
      toggleTheme,
      refreshProfile,
      refreshPreferences,
    }),
    [language, t, preferences, updatePreferences, preferencesError, profile, rates, ratesError, currencyOptions, formatPrice, theme, toggleTheme, refreshProfile, refreshPreferences],
  );

  return <AgoraWebContext.Provider value={value}>{children}</AgoraWebContext.Provider>;
}

export function useAgoraWeb(): AgoraWebContextValue {
  const ctx = useContext(AgoraWebContext);
  if (!ctx) throw new Error('useAgoraWeb must be used within AgoraWebProvider');
  return ctx;
}
