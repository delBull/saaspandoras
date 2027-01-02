import { AGORA_API_BASE_URL } from '@/src/config';

export type NotificationCategory =
  | 'governance'
  | 'marketplace'
  | 'wallet'
  | 'rewards'
  | 'security'
  | 'legal';

export interface AgoraNotification {
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  deepLink: string | null;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  ok: boolean;
  items: AgoraNotification[];
  unreadCount: number;
  nextCursor: string | null;
}

export type NotificationPreferences = {
  inApp: Record<NotificationCategory, boolean>;
  push: Record<NotificationCategory, boolean>;
};

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  'governance',
  'marketplace',
  'wallet',
  'rewards',
  'security',
  'legal',
];

export const CATEGORY_LABELS: Record<NotificationCategory, { es: string; en: string }> = {
  governance: { es: 'Gobernanza', en: 'Governance' },
  marketplace: { es: 'Marketplace', en: 'Marketplace' },
  wallet: { es: 'Wallet y PBOX', en: 'Wallet & PBOX' },
  rewards: { es: 'Recompensas', en: 'Rewards' },
  security: { es: 'Seguridad', en: 'Security' },
  legal: { es: 'Legal y términos', en: 'Legal & terms' },
};

async function parseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchNotifications(input?: {
  limit?: number;
  cursor?: string | null;
}): Promise<NotificationListResponse> {
  const params = new URLSearchParams();
  if (input?.limit) params.set('limit', String(input.limit));
  if (input?.cursor) params.set('cursor', input.cursor);
  const res = await fetch(
    `${AGORA_API_BASE_URL}/api/v1/me/notifications${params.toString() ? `?${params.toString()}` : ''}`,
    { credentials: 'include', headers: { Accept: 'application/json' } },
  );
  const data = await parseJson<NotificationListResponse & { error?: string; message?: string }>(res);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.message || data?.error || `HTTP ${res.status}`);
  }
  return {
    ok: true,
    items: Array.isArray(data.items) ? data.items : [],
    unreadCount: Number(data.unreadCount || 0),
    nextCursor: data.nextCursor ?? null,
  };
}

export async function markNotificationRead(id: string): Promise<void> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`HTTP ${res.status}`);
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/notifications/read-all`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/notification-preferences`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await parseJson<{ ok?: boolean; preferences?: NotificationPreferences }>(res);
  if (!res.ok || !data?.ok || !data.preferences) {
    throw new Error('No se pudieron cargar tus preferencias.');
  }
  return data.preferences;
}

export async function patchNotificationPreferences(
  patch: Partial<{ inApp: Partial<Record<NotificationCategory, boolean>>; push: Partial<Record<NotificationCategory, boolean>> }>,
): Promise<NotificationPreferences> {
  const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/notification-preferences`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ ok?: boolean; preferences?: NotificationPreferences; error?: string }>(res);
  if (!res.ok || !data?.ok || !data.preferences) {
    throw new Error(data?.error || 'No se pudieron guardar tus preferencias.');
  }
  return data.preferences;
}
