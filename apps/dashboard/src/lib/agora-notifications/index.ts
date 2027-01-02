import { z } from 'zod';
import {
  db,
  users,
  userNotifications,
  pushDevices,
  eq,
  and,
  desc,
  lt,
  isNull,
  count,
  sql,
} from '@saasfly/db-core';
import { normalizePboxWallet } from '@/lib/pbox/config';
import { resolveCoreUser } from '@/lib/pbox/ledger';

export const NOTIFICATION_CATEGORIES = [
  'governance',
  'marketplace',
  'wallet',
  'rewards',
  'security',
  'legal',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_CATEGORY_META: Record<
  NotificationCategory,
  { es: string; en: string; esHint: string; enHint: string }
> = {
  governance: {
    es: 'Gobernanza',
    en: 'Governance',
    esHint: 'Propuestas, votaciones y ejecuciones de DAOs.',
    enHint: 'DAO proposals, votes and executions.',
  },
  marketplace: {
    es: 'Marketplace',
    en: 'Marketplace',
    esHint: 'Compras, artefactos y novedades de tenants.',
    enHint: 'Purchases, artifacts and tenant news.',
  },
  wallet: {
    es: 'Wallet y PBOX',
    en: 'Wallet & PBOX',
    esHint: 'Estado de reclamos PBOX y movimientos de cuenta.',
    enHint: 'PBOX claim status and account activity.',
  },
  rewards: {
    es: 'Recompensas',
    en: 'Rewards',
    esHint: 'Beneficios, niveles y logros verificables.',
    enHint: 'Benefits, tiers and verifiable achievements.',
  },
  security: {
    es: 'Seguridad',
    en: 'Security',
    esHint: 'Sesiones, dispositivos y alertas críticas (siempre activo).',
    enHint: 'Sessions, devices and critical alerts (always on).',
  },
  legal: {
    es: 'Legal y términos',
    en: 'Legal & terms',
    esHint: 'Cambios de términos, privacidad y avisos obligatorios.',
    enHint: 'Terms, privacy changes and mandatory notices.',
  },
};

const categoryFlagsSchema = z.object({
  governance: z.boolean(),
  marketplace: z.boolean(),
  wallet: z.boolean(),
  rewards: z.boolean(),
  security: z.boolean(),
  legal: z.boolean(),
});

export const notificationPreferencesSchema = z
  .object({
    inApp: categoryFlagsSchema,
    push: categoryFlagsSchema,
  })
  .strict();

export const notificationPreferencesPatchSchema = z
  .object({
    inApp: categoryFlagsSchema.partial().strict().optional(),
    push: categoryFlagsSchema.partial().strict().optional(),
  })
  .strict();

export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;
export type NotificationPreferencesPatch = z.infer<typeof notificationPreferencesPatchSchema>;

const ALL_TRUE_FLAGS = {
  governance: true,
  marketplace: true,
  wallet: true,
  rewards: true,
  security: true,
  legal: true,
} as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inApp: { ...ALL_TRUE_FLAGS },
  push: { ...ALL_TRUE_FLAGS },
};

export const NOTIFICATION_PREF_TAG_PREFIX = 'agora_notif_pref:';

/** Seguridad y legal siempre quedan activas in-app (no se pueden desactivar). */
export function normalizeNotificationPreferences(
  prefs: NotificationPreferences,
): NotificationPreferences {
  return {
    inApp: { ...prefs.inApp, security: true, legal: true },
    push: { ...prefs.push, security: true, legal: true },
  };
}

export function extractNotificationPreferences(tags: unknown): NotificationPreferences {
  if (!Array.isArray(tags)) return DEFAULT_NOTIFICATION_PREFERENCES;
  const rawTag = tags.find(
    (tag): tag is string => typeof tag === 'string' && tag.startsWith(NOTIFICATION_PREF_TAG_PREFIX),
  );
  if (!rawTag) return DEFAULT_NOTIFICATION_PREFERENCES;
  try {
    const parsed = notificationPreferencesSchema.safeParse(
      JSON.parse(rawTag.slice(NOTIFICATION_PREF_TAG_PREFIX.length)),
    );
    return parsed.success ? normalizeNotificationPreferences(parsed.data) : DEFAULT_NOTIFICATION_PREFERENCES;
  } catch {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}

export function mergeNotificationPreferences(
  current: NotificationPreferences,
  patch: NotificationPreferencesPatch,
): NotificationPreferences {
  const merged = notificationPreferencesSchema.parse({
    inApp: { ...current.inApp, ...(patch.inApp ?? {}) },
    push: { ...current.push, ...(patch.push ?? {}) },
  });
  return normalizeNotificationPreferences(merged);
}

export function upsertNotificationPreferencesTag(
  tags: unknown,
  prefs: NotificationPreferences,
): string[] {
  const base = Array.isArray(tags)
    ? tags.filter(
        (tag): tag is string =>
          typeof tag === 'string' && !tag.startsWith(NOTIFICATION_PREF_TAG_PREFIX),
      )
    : [];
  return [...base, `${NOTIFICATION_PREF_TAG_PREFIX}${JSON.stringify(prefs)}`];
}

export interface CreateNotificationInput {
  userId?: string;
  wallet?: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  deepLink?: string;
  data?: Record<string, unknown>;
  dedupeKey?: string;
}

export interface CreateNotificationResult {
  id: string | null;
  skipped?: 'USER_NOT_FOUND' | 'PREF_DISABLED' | 'DUPLICATE';
}

async function resolveNotificationUser(input: CreateNotificationInput) {
  if (input.userId) {
    const rows = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
    return rows[0] ?? null;
  }
  const wallet = input.wallet ? normalizePboxWallet(input.wallet) : null;
  if (!wallet) return null;
  return resolveCoreUser({ walletAddress: wallet });
}

async function sendExpoPushToUser(
  userId: string,
  payload: { title: string; body: string; deepLink?: string | null; data?: Record<string, unknown> },
): Promise<void> {
  try {
    const devices = await db
      .select({ token: pushDevices.token })
      .from(pushDevices)
      .where(and(eq(pushDevices.userId, userId), eq(pushDevices.enabled, true)))
      .limit(20);
    if (devices.length === 0) return;

    const messages = devices.map((device) => ({
      to: device.token,
      title: payload.title,
      body: payload.body,
      sound: null,
      data: {
        ...(payload.data ?? {}),
        ...(payload.deepLink ? { deepLink: payload.deepLink } : {}),
      },
    }));

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (process.env.EXPO_ACCESS_TOKEN) {
      headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
    }

    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers,
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      console.warn('[notifications] Expo push dispatch failed:', res.status);
    }
  } catch (error) {
    // El push es best-effort: la notificación in-app ya quedó persistida.
    console.warn('[notifications] Expo push dispatch error:', error instanceof Error ? error.message : error);
  }
}

/**
 * Crea una notificación in-app (idempotente por `dedupeKey`) y despacha push
 * best-effort a los dispositivos registrados del usuario. Si el usuario no
 * existe en Core o desactivó la categoría in-app, no falla el flujo llamador.
 */
export async function createNotification(
  input: CreateNotificationInput,
): Promise<CreateNotificationResult> {
  const user = await resolveNotificationUser(input);
  if (!user) return { id: null, skipped: 'USER_NOT_FOUND' };

  const prefs = extractNotificationPreferences(user.tags);
  if (!prefs.inApp[input.category]) {
    return { id: null, skipped: 'PREF_DISABLED' };
  }

  const wallet = normalizePboxWallet(user.walletAddress || input.wallet || '') || input.wallet || '';
  if (!wallet) return { id: null, skipped: 'USER_NOT_FOUND' };

  const values = {
    userId: String(user.id),
    walletAddress: wallet,
    category: input.category,
    type: input.type,
    title: input.title.slice(0, 160),
    body: input.body,
    deepLink: input.deepLink ? input.deepLink.slice(0, 500) : null,
    data: input.data ?? {},
    dedupeKey: input.dedupeKey ? input.dedupeKey.slice(0, 255) : null,
  };

  let inserted: { id: string } | undefined;
  try {
    const rows = await db
      .insert(userNotifications)
      .values(values)
      .onConflictDoNothing({
        target: [userNotifications.userId, userNotifications.dedupeKey],
      })
      .returning({ id: userNotifications.id });
    inserted = rows[0];
  } catch (error) {
    console.error('[notifications] insert failed:', error);
    return { id: null };
  }

  if (!inserted) return { id: null, skipped: 'DUPLICATE' };

  if (prefs.push[input.category]) {
    void sendExpoPushToUser(String(user.id), {
      title: values.title,
      body: values.body,
      deepLink: values.deepLink,
      data: values.data,
    });
  }

  return { id: inserted.id };
}

export async function notifyArtifactMinted(input: {
  wallet: string;
  projectTitle: string;
  tenantSlug: string;
  quantity: number;
  txHash?: string;
  tier?: string | null;
  projectId?: number;
}): Promise<CreateNotificationResult> {
  const quantity = Math.max(1, Math.floor(Number(input.quantity) || 1));
  const slug = input.tenantSlug || 'snarai';
  return createNotification({
    wallet: input.wallet,
    category: 'marketplace',
    type: 'artifact_minted',
    title: `Artefacto emitido · ${input.projectTitle}`,
    body: `Se emitieron ${quantity} artefacto(s) de ${input.projectTitle} a tu wallet. 1 artefacto = 1 voto en su DAO.`,
    deepLink: `/marketplace/daos/${encodeURIComponent(slug)}`,
    data: {
      projectId: input.projectId ?? null,
      txHash: input.txHash ?? null,
      quantity,
      tier: input.tier ?? null,
    },
    dedupeKey: input.txHash ? `artifact_minted:${input.txHash}` : `artifact_minted:${slug}:${input.wallet.toLowerCase()}:${Date.now()}`,
  });
}

export async function notifyPboxClaimQueued(input: {
  userId: string;
  wallet: string;
  amount: number;
  claimId: string | number;
}): Promise<CreateNotificationResult> {
  return createNotification({
    userId: input.userId,
    wallet: input.wallet,
    category: 'wallet',
    type: 'pbox_claim_queued',
    title: 'Reclamo PBOX en cola',
    body: `Tu reclamo de ${input.amount} PBOX está en cola; se confirma on-chain en segundo plano.`,
    deepLink: '/marketplace/wallet',
    data: { claimId: String(input.claimId), amount: input.amount },
    dedupeKey: `pbox_claim_queued:${input.claimId}`,
  });
}

export interface NotificationRow {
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

export async function listNotificationsForUser(input: {
  userId: string;
  limit?: number;
  cursor?: string | null;
}): Promise<{ items: NotificationRow[]; unreadCount: number; nextCursor: string | null }> {
  const limit = Math.min(Math.max(Math.floor(Number(input.limit) || 20), 1), 50);
  const cursorDate = input.cursor ? new Date(input.cursor) : null;
  const validCursor = cursorDate && !Number.isNaN(cursorDate.getTime()) ? cursorDate : null;

  const where = validCursor
    ? and(eq(userNotifications.userId, input.userId), lt(userNotifications.createdAt, validCursor))
    : eq(userNotifications.userId, input.userId);

  const rows = await db
    .select()
    .from(userNotifications)
    .where(where)
    .orderBy(desc(userNotifications.createdAt))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);

  const unreadRows = await db
    .select({ value: count() })
    .from(userNotifications)
    .where(and(eq(userNotifications.userId, input.userId), isNull(userNotifications.readAt)));

  const unreadCount = Number(unreadRows[0]?.value ?? 0);

  return {
    items: page.map((row) => ({
      id: row.id,
      category: row.category as NotificationCategory,
      type: row.type,
      title: row.title,
      body: row.body,
      deepLink: row.deepLink ?? null,
      data: (row.data ?? {}) as Record<string, unknown>,
      readAt: row.readAt ? new Date(row.readAt).toISOString() : null,
      createdAt: new Date(row.createdAt).toISOString(),
    })),
    unreadCount,
    nextCursor: hasMore && page.length > 0 && page[page.length - 1]
      ? new Date(page[page.length - 1]!.createdAt).toISOString()
      : null,
  };
}

export async function markNotificationRead(input: {
  userId: string;
  notificationId: string;
}): Promise<boolean> {
  const rows = await db
    .update(userNotifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(userNotifications.id, input.notificationId),
        eq(userNotifications.userId, input.userId),
      ),
    )
    .returning({ id: userNotifications.id });
  return rows.length > 0;
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const rows = await db
    .update(userNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(userNotifications.userId, userId), isNull(userNotifications.readAt)))
    .returning({ id: userNotifications.id });
  return rows.length;
}

export async function getUnreadCountForUser(userId: string): Promise<number> {
  const rows = await db
    .select({ value: count() })
    .from(userNotifications)
    .where(and(eq(userNotifications.userId, userId), isNull(userNotifications.readAt)));
  return Number(rows[0]?.value ?? 0);
}

/** Helper para cron/eventos: SQL que evita duplicados por dedupeKey (usado en pruebas). */
export const notificationDedupeSql = sql`coalesce(dedupe_key, '')`;
