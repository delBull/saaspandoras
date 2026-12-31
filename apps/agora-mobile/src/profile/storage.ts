import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY = 'agora.profile.prefs.v1';
const CONTACTS_KEY = 'agora.profile.contacts.v1';

export type DefaultCurrency = string;
export type ProfileLanguage = 'es' | 'en';

export interface ProfilePreferences {
  emailRecoveryEnabled: boolean;
  usernamePrivate: boolean;
  defaultCurrency: DefaultCurrency;
  language: ProfileLanguage;
  marketingConsent: boolean;
  analyticsConsent: boolean;
}

export const DEFAULT_PROFILE_PREFERENCES: ProfilePreferences = {
  emailRecoveryEnabled: false,
  usernamePrivate: false,
  defaultCurrency: 'MXN',
  language: 'es',
  marketingConsent: false,
  analyticsConsent: false,
};

export async function getProfilePreferences(): Promise<ProfilePreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PROFILE_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<ProfilePreferences>;
    return {
      emailRecoveryEnabled: parsed.emailRecoveryEnabled === true,
      usernamePrivate: parsed.usernamePrivate === true,
      defaultCurrency:
        typeof parsed.defaultCurrency === 'string' && /^[A-Z]{3}$/.test(parsed.defaultCurrency)
          ? parsed.defaultCurrency
          : 'MXN',
      language: parsed.language === 'en' ? 'en' : 'es',
      marketingConsent: parsed.marketingConsent === true,
      analyticsConsent: parsed.analyticsConsent === true,
    };
  } catch {
    return DEFAULT_PROFILE_PREFERENCES;
  }
}

export async function saveProfilePreferences(prefs: ProfilePreferences): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export interface SavedContact {
  id: string;
  name: string;
  email?: string;
  wallet?: string;
  note?: string;
  createdAt: string;
}

export async function getSavedContacts(): Promise<SavedContact[]> {
  try {
    const raw = await AsyncStorage.getItem(CONTACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedContact =>
        Boolean(item) && typeof item.id === 'string' && typeof item.name === 'string',
    );
  } catch {
    return [];
  }
}

export async function saveSavedContacts(contacts: SavedContact[]): Promise<void> {
  await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
}

export async function clearProfileLocalData(): Promise<void> {
  await AsyncStorage.multiRemove([PREFS_KEY, CONTACTS_KEY]);
}
