const FAV_KEY = 'agora.web.favorites.v1';

export function getWebFavorites(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWebFavorites(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(new Set(slugs))));
  } catch {
    // noop
  }
}

export function isWebFavorite(slug: string): boolean {
  return getWebFavorites().includes(slug);
}

export function toggleWebFavorite(slug: string): boolean {
  const current = getWebFavorites();
  const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
  saveWebFavorites(next);
  return next.includes(slug);
}
