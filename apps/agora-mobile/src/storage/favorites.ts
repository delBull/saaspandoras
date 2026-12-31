import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'agora.favorites.listings.v1';

export async function getFavoriteSlugs(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export async function isFavoriteListing(slug: string): Promise<boolean> {
  const list = await getFavoriteSlugs();
  return list.includes(slug);
}

export async function toggleFavoriteListing(slug: string): Promise<string[]> {
  const clean = slug.trim().toLowerCase();
  const list = await getFavoriteSlugs();
  const next = list.includes(clean) ? list.filter((s) => s !== clean) : [clean, ...list];
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Si el storage falla, devolvemos el estado previo para no mentir en UI.
    return list;
  }
  return next;
}
