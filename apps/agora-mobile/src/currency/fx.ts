export interface PriceLike {
  amount: number | null;
  currency: string;
  formatted: string;
  isCustomQuote?: boolean;
}

const CURRENCY_NAMES: Record<string, { es: string; en: string }> = {
  USD: { es: 'Dólar estadounidense', en: 'US Dollar' },
  MXN: { es: 'Peso mexicano', en: 'Mexican Peso' },
  EUR: { es: 'Euro', en: 'Euro' },
  GBP: { es: 'Libra esterlina', en: 'British Pound' },
  CAD: { es: 'Dólar canadiense', en: 'Canadian Dollar' },
  JPY: { es: 'Yen japonés', en: 'Japanese Yen' },
  CHF: { es: 'Franco suizo', en: 'Swiss Franc' },
  AUD: { es: 'Dólar australiano', en: 'Australian Dollar' },
  NZD: { es: 'Dólar neozelandés', en: 'New Zealand Dollar' },
  CNY: { es: 'Yuan chino', en: 'Chinese Yuan' },
  BRL: { es: 'Real brasileño', en: 'Brazilian Real' },
  ARS: { es: 'Peso argentino', en: 'Argentine Peso' },
  CLP: { es: 'Peso chileno', en: 'Chilean Peso' },
  COP: { es: 'Peso colombiano', en: 'Colombian Peso' },
  PEN: { es: 'Sol peruano', en: 'Peruvian Sol' },
  UYU: { es: 'Peso uruguayo', en: 'Uruguayan Peso' },
  PYG: { es: 'Guaraní paraguayo', en: 'Paraguayan Guarani' },
  BOB: { es: 'Boliviano', en: 'Bolivian Boliviano' },
  CRC: { es: 'Colón costarricense', en: 'Costa Rican Colón' },
  GTQ: { es: 'Quetzal guatemalteco', en: 'Guatemalan Quetzal' },
  DOP: { es: 'Peso dominicano', en: 'Dominican Peso' },
  INR: { es: 'Rupia india', en: 'Indian Rupee' },
  KRW: { es: 'Won surcoreano', en: 'South Korean Won' },
  SGD: { es: 'Dólar de Singapur', en: 'Singapore Dollar' },
  HKD: { es: 'Dólar de Hong Kong', en: 'Hong Kong Dollar' },
  SEK: { es: 'Corona sueca', en: 'Swedish Krona' },
  NOK: { es: 'Corona noruega', en: 'Norwegian Krone' },
  DKK: { es: 'Corona danesa', en: 'Danish Krone' },
  PLN: { es: 'Zloty polaco', en: 'Polish Zloty' },
  ZAR: { es: 'Rand sudafricano', en: 'South African Rand' },
  AED: { es: 'Dírham de EAU', en: 'UAE Dirham' },
  TRY: { es: 'Lira turca', en: 'Turkish Lira' },
};

export const PRIORITY_CURRENCIES = [
  'MXN',
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'COP',
  'ARS',
  'BRL',
  'CLP',
  'PEN',
  'JPY',
  'CHF',
];

export const FALLBACK_CURRENCIES = [
  'MXN',
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'COP',
  'ARS',
  'BRL',
  'CLP',
  'PEN',
  'UYU',
  'JPY',
  'CHF',
  'AUD',
];

export function currencyName(code: string, language: 'es' | 'en'): string {
  const upper = code.toUpperCase();
  const known = CURRENCY_NAMES[upper];
  if (known) return known[language];
  try {
    const display = new Intl.DisplayNames([language === 'en' ? 'en' : 'es'], {
      type: 'currency',
    });
    const resolved = display.of(upper);
    if (resolved && resolved !== upper) return resolved;
  } catch {
    // Hermes sin Intl.DisplayNames: devolvemos el código ISO.
  }
  return upper;
}

export function sortedCurrencyCodes(
  rates: Record<string, number> | null,
  language: 'es' | 'en',
): string[] {
  const available = rates
    ? Object.keys(rates).filter((code) => /^[A-Z]{3}$/.test(code))
    : [...FALLBACK_CURRENCIES];
  if (!available.includes('USD')) available.push('USD');
  const priority = PRIORITY_CURRENCIES.filter((code) => available.includes(code));
  const rest = available
    .filter((code) => !priority.includes(code))
    .sort((a, b) =>
      currencyName(a, language).localeCompare(currencyName(b, language)),
    );
  return [...priority, ...rest];
}

function localizedFormatted(formatted: string, language: 'es' | 'en'): string {
  const trimmed = formatted.trim();
  if (language === 'en') {
    if (/^gratuito$/i.test(trimmed)) return 'Free';
    if (/^cotizaci[oó]n\s*\/\s*consulta$/i.test(trimmed)) return 'Custom quote';
  } else {
    if (/^free$/i.test(trimmed)) return 'Gratuito';
    if (/^custom quote$/i.test(trimmed)) return 'Cotización / Consulta';
  }
  return formatted;
}

/**
 * Convierte un precio real de la ficha a la moneda preferida del usuario.
 * Si no hay monto, es cotización o faltan tipos de cambio, conserva el texto
 * original del backend: nunca inventa una conversión.
 */
export function formatConvertedPrice(
  pricing: PriceLike | null | undefined,
  targetCurrency: string,
  language: 'es' | 'en',
  rates: Record<string, number> | null,
): string {
  if (!pricing) return '—';
  if (pricing.isCustomQuote) {
    return language === 'en' ? 'Custom quote' : 'Cotización / Consulta';
  }
  if (
    pricing.amount === null ||
    pricing.amount === undefined ||
    !Number.isFinite(pricing.amount) ||
    pricing.amount <= 0
  ) {
    return localizedFormatted(pricing.formatted, language);
  }
  const from = (pricing.currency || 'USD').toUpperCase();
  const to = (targetCurrency || 'USD').toUpperCase();
  if (!rates || !rates[from] || !rates[to]) {
    return localizedFormatted(pricing.formatted, language);
  }
  const amountUsd = from === 'USD' ? pricing.amount : pricing.amount / rates[from];
  const converted = amountUsd * rates[to];
  if (!Number.isFinite(converted)) {
    return localizedFormatted(pricing.formatted, language);
  }
  const locale = language === 'en' ? 'en-US' : 'es-MX';
  const fractionDigits = converted > 0 && converted < 1 ? 4 : 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: to,
      minimumFractionDigits: 2,
      maximumFractionDigits: fractionDigits,
    }).format(converted);
  } catch {
    return localizedFormatted(pricing.formatted, language);
  }
}
