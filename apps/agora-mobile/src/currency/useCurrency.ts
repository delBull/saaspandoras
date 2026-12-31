import { useCallback, useEffect, useMemo, useState } from 'react';
import { AGORA_API_BASE_URL } from '@/src/config';
import { useProfile } from '@/src/profile/ProfileContext';
import { useI18n } from '@/src/i18n';
import {
  currencyName,
  formatConvertedPrice,
  sortedCurrencyCodes,
  type PriceLike,
} from '@/src/currency/fx';

let cachedRates: Record<string, number> | null = null;
let ratesPromise: Promise<Record<string, number>> | null = null;
let cachedUpdatedAt: string | null = null;

async function loadRates(): Promise<Record<string, number>> {
  if (cachedRates) return cachedRates;
  if (!ratesPromise) {
    ratesPromise = fetch(`${AGORA_API_BASE_URL}/api/v1/fx/rates`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; rates?: Record<string, number>; updatedAt?: string }
          | null;
        if (!res.ok || !data?.ok || !data.rates) {
          throw new Error('Tipos de cambio no disponibles.');
        }
        const sanitized: Record<string, number> = {};
        for (const [code, value] of Object.entries(data.rates)) {
          const rate = Number(value);
          if (/^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && rate > 0) {
            sanitized[code] = rate;
          }
        }
        if (Object.keys(sanitized).length < 2) throw new Error('Tipos de cambio vacíos.');
        cachedRates = sanitized;
        cachedUpdatedAt = data.updatedAt || null;
        return sanitized;
      })
      .catch((err) => {
        ratesPromise = null;
        throw err;
      });
  }
  return ratesPromise;
}

export function useCurrency() {
  const { preferences } = useProfile();
  const { language } = useI18n();
  const [rates, setRates] = useState<Record<string, number> | null>(cachedRates);
  const [updatedAt, setUpdatedAt] = useState<string | null>(cachedUpdatedAt);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cachedRates);

  useEffect(() => {
    let active = true;
    if (cachedRates) {
      setRates(cachedRates);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    void loadRates()
      .then((next) => {
        if (!active) return;
        setRates(next);
        setUpdatedAt(cachedUpdatedAt);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Tipos de cambio no disponibles.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const defaultCurrency = preferences.defaultCurrency || 'MXN';
  const formatPrice = useCallback(
    (pricing: PriceLike | null | undefined) =>
      formatConvertedPrice(pricing, defaultCurrency, language, rates),
    [defaultCurrency, language, rates],
  );

  const currencyOptions = useMemo(
    () =>
      sortedCurrencyCodes(rates, language).map((code) => ({
        value: code,
        label: `${code} · ${currencyName(code, language)}`,
      })),
    [language, rates],
  );

  return {
    defaultCurrency,
    rates,
    updatedAt,
    loading,
    error,
    formatPrice,
    currencyOptions,
    currencyName: (code: string) => currencyName(code, language),
  };
}
