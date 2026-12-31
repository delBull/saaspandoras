import { AGORA_API_BASE_URL } from '@/src/config';
import type { ProfilePreferences } from '@/src/profile/storage';

export interface AgoraProfile {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  walletAddress: string | null;
  username?: string | null;
}

async function parseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** GET /api/profile — sesión Core verificada (cookie). */
function normalizeImageUrl(image: string | null | undefined): string | null {
  if (!image) return null;
  if (image.startsWith('http://') || image.startsWith('https://')) return image;
  if (image.startsWith('/')) return `${AGORA_API_BASE_URL}${image}`;
  return null;
}

export async function fetchAgoraProfile(): Promise<AgoraProfile> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/profile`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<AgoraProfile & { message?: string; error?: string }>(res);
  if (!res.ok || !data) {
    throw new Error(data?.message || data?.error || 'No se pudo cargar tu perfil.');
  }
  return {
    id: String(data.id || ''),
    name: data.name ?? null,
    email: data.email ?? null,
    image: normalizeImageUrl(data.image),
    walletAddress: data.walletAddress ?? null,
    username: data.username ?? null,
  };
}

/** POST /api/profile/upload-avatar — sube foto a Vercel Blob y actualiza users.image. */
export async function uploadAgoraAvatar(file: {
  uri: string;
  name: string;
  type: string;
}): Promise<string> {
  const form = new FormData();
  form.append('avatar', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  const res = await fetch(`${AGORA_API_BASE_URL}/api/profile/upload-avatar`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    body: form,
  });
  const data = await parseJson<{
    success?: boolean;
    imageUrl?: string;
    error?: string;
    message?: string;
  }>(res);
  if (!res.ok || !data?.success || !data.imageUrl) {
    throw new Error(data?.error || data?.message || 'No se pudo actualizar tu foto.');
  }
  return data.imageUrl;
}

/** GET /api/v1/me/profile/preferences — preferencias del perfil autenticado. */
export async function fetchRemoteProfilePreferences(): Promise<{
  preferences: ProfilePreferences;
  hasEmail: boolean;
}> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/profile/preferences`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<{
    ok?: boolean;
    preferences?: Partial<ProfilePreferences>;
    hasEmail?: boolean;
    error?: string;
    message?: string;
  }>(res);
  if (!res.ok || !data?.ok || !data.preferences) {
    throw new Error(data?.message || data?.error || 'No se pudieron cargar tus preferencias.');
  }
  return {
    preferences: {
      emailRecoveryEnabled: data.preferences.emailRecoveryEnabled === true,
      usernamePrivate: data.preferences.usernamePrivate === true,
      defaultCurrency:
        typeof data.preferences.defaultCurrency === 'string' &&
        /^[A-Z]{3}$/.test(data.preferences.defaultCurrency)
          ? data.preferences.defaultCurrency
          : 'MXN',
      language: data.preferences.language === 'en' ? 'en' : 'es',
      marketingConsent: data.preferences.marketingConsent === true,
      analyticsConsent: data.preferences.analyticsConsent === true,
    },
    hasEmail: data.hasEmail === true,
  };
}

/** PATCH /api/v1/me/profile/preferences — guarda sólo los campos enviados. */
export async function patchRemoteProfilePreferences(
  patch: Partial<ProfilePreferences>,
): Promise<ProfilePreferences> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/profile/preferences`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{
    ok?: boolean;
    preferences?: Partial<ProfilePreferences>;
    error?: string;
    message?: string;
  }>(res);
  if (!res.ok || !data?.ok || !data.preferences) {
    throw new Error(data?.message || data?.error || 'No se pudieron guardar tus preferencias.');
  }
  return {
    emailRecoveryEnabled: data.preferences.emailRecoveryEnabled === true,
    usernamePrivate: data.preferences.usernamePrivate === true,
    defaultCurrency:
      typeof data.preferences.defaultCurrency === 'string' &&
      /^[A-Z]{3}$/.test(data.preferences.defaultCurrency)
        ? data.preferences.defaultCurrency
        : 'MXN',
    language: data.preferences.language === 'en' ? 'en' : 'es',
    marketingConsent: data.preferences.marketingConsent === true,
    analyticsConsent: data.preferences.analyticsConsent === true,
  };
}

export interface ReferralStats {
  referralLink: string;
  stats: {
    totalReferrals: number | string;
    completedReferrals: number | string;
    pendingReferrals: number | string;
  };
  recentReferrals: Array<{
    id: number;
    referredWalletAddress: string;
    status: string;
    referralSource: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
}

/** GET /api/referrals/my — enlace y estadísticas del usuario con sesión verificada. */
export async function fetchReferrals(): Promise<ReferralStats> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/referrals/my`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<ReferralStats & { message?: string; error?: string }>(res);
  if (!res.ok || !data?.referralLink) {
    throw new Error(data?.message || data?.error || 'No se pudo cargar tu programa de referidos.');
  }
  return {
    referralLink: data.referralLink,
    stats: {
      totalReferrals: Number(data.stats?.totalReferrals || 0),
      completedReferrals: Number(data.stats?.completedReferrals || 0),
      pendingReferrals: Number(data.stats?.pendingReferrals || 0),
    },
    recentReferrals: Array.isArray(data.recentReferrals) ? data.recentReferrals : [],
  };
}

/** GET /api/auth/passkey-link/status — indica si el host actual tiene passkey vinculada. */
export async function fetchPasskeyStatus(): Promise<{ authenticated: boolean; hasPasskey: boolean }> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/auth/passkey-link/status`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<{ authenticated?: boolean; hasPasskey?: boolean }>(res);
  if (!res.ok || !data) {
    throw new Error('No se pudo consultar el estado de passkey.');
  }
  return {
    authenticated: data.authenticated === true,
    hasPasskey: data.hasPasskey === true,
  };
}
