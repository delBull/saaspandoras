import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import {
  fetchAgoraProfile,
  fetchRemoteProfilePreferences,
  patchRemoteProfilePreferences,
  uploadAgoraAvatar,
  type AgoraProfile,
} from '@/src/profile/api';
import {
  DEFAULT_PROFILE_PREFERENCES,
  getProfilePreferences,
  saveProfilePreferences,
  type ProfilePreferences,
} from '@/src/profile/storage';

const CACHE_KEY = 'agora.profile.cache.v1';

interface CachedProfile {
  address: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

interface ProfileContextValue {
  loading: boolean;
  error: string | null;
  profile: AgoraProfile | null;
  avatarUrl: string | null;
  refreshing: boolean;
  refreshProfile: () => Promise<void>;
  uploadAvatar: (file: { uri: string; name: string; type: string }) => Promise<string>;
  clearProfileCache: () => Promise<void>;
  preferences: ProfilePreferences;
  preferencesSyncing: boolean;
  preferencesError: string | null;
  updatePreferences: (patch: Partial<ProfilePreferences>) => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const auth = useAgoraAuth();
  const [profile, setProfile] = useState<AgoraProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<ProfilePreferences>(
    DEFAULT_PROFILE_PREFERENCES,
  );
  const [preferencesSyncing, setPreferencesSyncing] = useState(false);
  const [preferencesError, setPreferencesError] = useState<string | null>(null);

  const loadCached = useCallback(async (address: string): Promise<CachedProfile | null> => {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedProfile;
      if (parsed?.address?.toLowerCase() === address.toLowerCase()) return parsed;
      return null;
    } catch {
      return null;
    }
  }, []);

  const cacheProfile = useCallback(async (next: AgoraProfile, address: string) => {
    try {
      const cached: CachedProfile = {
        address,
        name: next.name,
        email: next.email,
        image: next.image,
      };
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cached));
    } catch {
      // Caché local no crítica; el perfil remoto sigue siendo la fuente de verdad.
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    if (auth.status !== 'authenticated' || !auth.address) return;
    setPreferencesSyncing(true);
    setPreferencesError(null);
    try {
      const remote = await fetchRemoteProfilePreferences();
      setPreferences(remote.preferences);
      await saveProfilePreferences(remote.preferences);
    } catch (err) {
      setPreferencesError(
        err instanceof Error
          ? `${err.message} Se conserva la preferencia guardada en este dispositivo.`
          : 'No se pudo sincronizar con tu cuenta; se conserva la preferencia local.',
      );
    } finally {
      setPreferencesSyncing(false);
    }
  }, [auth.address, auth.status]);

  const refreshProfile = useCallback(async () => {
    if (auth.status !== 'authenticated' || !auth.address) return;
    setRefreshing(true);
    setError(null);
    try {
      const next = await fetchAgoraProfile();
      setProfile(next);
      await cacheProfile(next, auth.address);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu perfil.');
    } finally {
      setRefreshing(false);
    }
    await refreshPreferences();
  }, [auth.address, auth.status, cacheProfile, refreshPreferences]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      if (auth.status !== 'authenticated' || !auth.address) {
        setProfile(null);
        setError(null);
        setLoading(false);
        setPreferencesError(null);
        setPreferencesSyncing(false);
        const localOnly = await getProfilePreferences();
        if (active) setPreferences(localOnly);
        return;
      }
      setLoading(true);
      setError(null);
      // 0) Preferencias locales inmediatas (offline-first), luego se revalida servidor.
      const localPrefs = await getProfilePreferences();
      if (!active) return;
      setPreferences(localPrefs);
      setPreferencesSyncing(true);
      setPreferencesError(null);
      void fetchRemoteProfilePreferences()
        .then(async (remote) => {
          if (!active) return;
          setPreferences(remote.preferences);
          await saveProfilePreferences(remote.preferences);
        })
        .catch((err) => {
          if (!active) return;
          setPreferencesError(
            err instanceof Error
              ? `${err.message} Se conserva la preferencia guardada en este dispositivo.`
              : 'No se pudo sincronizar con tu cuenta; se conserva la preferencia local.',
          );
        })
        .finally(() => {
          if (active) setPreferencesSyncing(false);
        });
      // 1) Muestra caché del dispositivo (avatar/identidad) sin esperar red.
      const cached = await loadCached(auth.address);
      if (active && cached) {
        setProfile({
          id: '',
          name: cached.name,
          email: cached.email,
          image: cached.image,
          walletAddress: auth.address,
          username: null,
        });
      }
      // 2) Revalida contra Core; si falla, conserva caché y expone error honesto.
      try {
        const next = await fetchAgoraProfile();
        if (!active) return;
        setProfile(next);
        await cacheProfile(next, auth.address);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar tu perfil.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [auth.address, auth.status, cacheProfile, loadCached]);

  const uploadAvatar = useCallback(
    async (file: { uri: string; name: string; type: string }) => {
      if (auth.status !== 'authenticated' || !auth.address) {
        throw new Error('Inicia sesión para actualizar tu foto.');
      }
      const imageUrl = await uploadAgoraAvatar(file);
      setProfile((prev) => {
        const next: AgoraProfile = {
          id: prev?.id || '',
          name: prev?.name ?? null,
          email: prev?.email ?? null,
          image: imageUrl,
          walletAddress: prev?.walletAddress || auth.address,
          username: prev?.username ?? null,
        };
        void cacheProfile(next, auth.address!);
        return next;
      });
      return imageUrl;
    },
    [auth.address, auth.status, cacheProfile],
  );

  const updatePreferences = useCallback(
    async (patch: Partial<ProfilePreferences>) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      setPreferencesError(null);
      try {
        await saveProfilePreferences(next);
      } catch {
        setPreferencesError('No se pudo guardar en este dispositivo.');
        return;
      }
      if (auth.status !== 'authenticated') {
        setPreferencesError('Inicia sesión para sincronizar tus preferencias con tu cuenta.');
        return;
      }
      setPreferencesSyncing(true);
      try {
        const remote = await patchRemoteProfilePreferences(patch);
        setPreferences(remote);
        await saveProfilePreferences(remote);
      } catch (err) {
        setPreferencesError(
          err instanceof Error
            ? `${err.message} Guardado en este dispositivo.`
            : 'No se pudo sincronizar con tu cuenta; guardado en este dispositivo.',
        );
      } finally {
        setPreferencesSyncing(false);
      }
    },
    [auth.status, preferences],
  );

  const clearProfileCache = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
    } catch {
      // Best-effort.
    }
    setProfile(null);
    setError(null);
  }, []);

  const value = useMemo<ProfileContextValue>(
    () => ({
      loading,
      error,
      profile,
      avatarUrl: profile?.image || null,
      refreshing,
      refreshProfile,
      uploadAvatar,
      clearProfileCache,
      preferences,
      preferencesSyncing,
      preferencesError,
      updatePreferences,
      refreshPreferences,
    }),
    [
      loading,
      error,
      profile,
      refreshing,
      refreshProfile,
      uploadAvatar,
      clearProfileCache,
      preferences,
      preferencesSyncing,
      preferencesError,
      updatePreferences,
      refreshPreferences,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile debe usarse dentro de ProfileProvider');
  return ctx;
}
