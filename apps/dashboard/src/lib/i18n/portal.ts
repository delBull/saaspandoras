export type PortalLocale = 'es' | 'en';

export const PORTAL_LOCALE_COOKIE = 'portal_locale';

export function normalizePortalLocale(value?: unknown): PortalLocale {
  const clean = String(value ?? '').trim().toLowerCase();
  if (clean === 'en' || clean.startsWith('en-') || clean.startsWith('en_')) return 'en';
  return 'es';
}

/** Side-by-side ES/EN copy helper for server components. */
export function pickPortalCopy(locale: PortalLocale, es: string, en: string): string {
  return locale === 'en' ? en : es;
}
