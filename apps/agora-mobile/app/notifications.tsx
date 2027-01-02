import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { useI18n } from '@/src/i18n';
import { AGORA_API_BASE_URL } from '@/src/config';
import { SheetModal } from '@/src/components/SheetModal';
import {
  CATEGORY_LABELS,
  NOTIFICATION_CATEGORIES,
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  patchNotificationPreferences,
  type AgoraNotification,
  type NotificationCategory,
  type NotificationPreferences,
} from '@/src/notifications/api';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

const CATEGORY_ICONS: Record<NotificationCategory, string> = {
  governance: 'building.columns.fill',
  marketplace: 'bag.fill',
  wallet: 'wallet.pass.fill',
  rewards: 'star.fill',
  security: 'lock.shield.fill',
  legal: 'doc.text.fill',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function NotificationsScreen() {
  useTheme();
  const router = useRouter();
  const auth = useAgoraAuth();
  const { t, isEnglish } = useI18n();
  const [items, setItems] = useState<AgoraNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [prefsBusy, setPrefsBusy] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (!auth.address) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications({ limit: 40 });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar tus notificaciones.', 'Could not load notifications.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [auth.address, t]);

  useEffect(() => {
    if (auth.status === 'authenticated') void load();
  }, [auth.status, load]);

  const openPreferences = async () => {
    setPrefsOpen(true);
    if (prefs) return;
    try {
      setPrefs(await fetchNotificationPreferences());
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar tus preferencias.', 'Could not load preferences.'));
    }
  };

  const togglePref = async (
    channel: 'inApp' | 'push',
    category: NotificationCategory,
  ) => {
    if (!prefs || prefsBusy) return;
    const next = {
      ...prefs,
      [channel]: { ...prefs[channel], [category]: !prefs[channel][category] },
    };
    setPrefs(next);
    setPrefsBusy(true);
    try {
      const saved = await patchNotificationPreferences({ [channel]: { [category]: next[channel][category] } });
      setPrefs(saved);
    } catch (err) {
      setPrefs(prefs);
      setError(err instanceof Error ? err.message : t('No se pudo guardar la preferencia.', 'Could not save preference.'));
    } finally {
      setPrefsBusy(false);
    }
  };

  const handleReadAll = async () => {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
      setUnreadCount(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo marcar como leído.', 'Could not mark as read.'));
    }
  };

  const handleOpen = async (item: AgoraNotification) => {
    if (!item.readAt) {
      try {
        await markNotificationRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Si falla marcado, igual navegamos al destino.
      }
    }
    const link = item.deepLink;
    if (!link) return;
    if (link.startsWith('/listing/')) {
      router.push(link as any);
      return;
    }
    if (link.startsWith('/marketplace/daos/snarai') || link.startsWith('/marketplace/wallet')) {
      // Destinos con equivalente nativo útil.
      if (link.startsWith('/marketplace/daos/')) {
        router.push('/governance');
        return;
      }
      router.push('/wallet');
      return;
    }
    void Linking.openURL(`${AGORA_API_BASE_URL}${link}`);
  };

  if (auth.status !== 'authenticated') {
    return (
      <View style={styles.center}>
        <View style={styles.bellCircle}>
          <SymbolView name="bell.fill" size={24} tintColor={colors.accent} fallback={<Text style={styles.bellGlyph}>◔</Text>} />
        </View>
        <Text style={styles.emptyTitle}>{t('ENTRA PARA VER TUS AVISOS', 'SIGN IN TO SEE YOUR ALERTS')}</Text>
        <Text style={styles.emptyText}>
          {t(
            'Las notificaciones de compras, gobernanza y PBOX se guardan en tu cuenta Agora.',
            'Purchase, governance and PBOX notifications are stored in your Agora account.',
          )}
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.push('/wallet')}>
          <Text style={styles.primaryBtnText}>{t('INICIAR SESIÓN', 'SIGN IN')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} />}
      >
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.eyebrow}>{t('TU BANDEJA', 'YOUR INBOX')}</Text>
            <Text style={styles.title}>{t('NOTIFICACIONES', 'NOTIFICATIONS')}</Text>
            <Text style={styles.subtitle}>
              {unreadCount > 0
                ? t(`${unreadCount} sin leer`, `${unreadCount} unread`)
                : t('Al día', 'All caught up')}
            </Text>
          </View>
          <Pressable style={styles.iconBtn} onPress={() => void openPreferences()} hitSlop={6}>
            <SymbolView name="slider.horizontal.3" size={17} tintColor={colors.text} fallback={<Text style={styles.iconGlyph}>⚙</Text>} />
          </Pressable>
          <Pressable
            style={[styles.readAllBtn, unreadCount === 0 && styles.disabled]}
            onPress={() => void handleReadAll()}
            disabled={unreadCount === 0}
          >
            <Text style={styles.readAllText}>{t('LEER TODO', 'READ ALL')}</Text>
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void load()} hitSlop={6}>
              <Text style={styles.retryText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : null}

        {loading && items.length === 0 ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.emptyText}>{t('Cargando…', 'Loading…')}</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t('SIN AVISOS POR AHORA', 'NO ALERTS YET')}</Text>
            <Text style={styles.emptyText}>
              {t(
                'Cuando adquieras artefactos, reclames PBOX o haya actividad en tus DAOs, lo verás aquí.',
                'When you acquire artifacts, claim PBOX or your DAOs have activity, you will see it here.',
              )}
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const unread = !item.readAt;
            const icon = CATEGORY_ICONS[item.category] || 'bell.fill';
            return (
              <Pressable
                key={item.id}
                style={[styles.card, unread && styles.cardUnread]}
                onPress={() => void handleOpen(item)}
              >
                <View style={[styles.itemIcon, unread && styles.itemIconUnread]}>
                  <SymbolView name={icon as any} size={16} tintColor={unread ? colors.accent : colors.textMuted} fallback={<Text style={styles.itemGlyph}>•</Text>} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.cardTop}>
                    <Text style={styles.category}>
                      {isEnglish ? CATEGORY_LABELS[item.category]?.en : CATEGORY_LABELS[item.category]?.es}
                    </Text>
                    <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
                  </View>
                  <Text style={[styles.cardTitle, !unread && styles.cardTitleRead]}>{item.title}</Text>
                  <Text style={styles.cardBody}>{item.body}</Text>
                </View>
                {unread ? <View style={styles.unreadDot} /> : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <SheetModal
        visible={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        eyebrow={t('PREFERENCIAS', 'PREFERENCES')}
        title={t('Qué quieres recibir', 'What you receive')}
      >
        <Text style={styles.mutedText}>
          {t(
            'Seguridad y legal siempre quedan activas. Puedes apagar el resto en la app o en push.',
            'Security and legal stay on. You can turn the rest off in-app or on push.',
          )}
        </Text>
        {prefs ? (
          NOTIFICATION_CATEGORIES.map((category) => {
            const locked = category === 'security' || category === 'legal';
            return (
              <View key={category} style={styles.prefRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.prefTitle}>
                    {isEnglish ? CATEGORY_LABELS[category].en : CATEGORY_LABELS[category].es}
                  </Text>
                  <View style={styles.prefToggles}>
                    <View style={styles.prefToggle}>
                      <Text style={styles.prefToggleLabel}>{t('App', 'In-app')}</Text>
                      <Switch
                        value={prefs.inApp[category]}
                        disabled={locked || prefsBusy}
                        onValueChange={() => void togglePref('inApp', category)}
                        trackColor={{ false: colors.borderStrong, true: colors.accent }}
                        thumbColor={colors.surface}
                      />
                    </View>
                    <View style={styles.prefToggle}>
                      <Text style={styles.prefToggleLabel}>Push</Text>
                      <Switch
                        value={prefs.push[category]}
                        disabled={locked || prefsBusy}
                        onValueChange={() => void togglePref('push', category)}
                        trackColor={{ false: colors.borderStrong, true: colors.accent }}
                        thumbColor={colors.surface}
                      />
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        ) : (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.accent} />
          </View>
        )}
      </SheetModal>
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 48, gap: 12 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  centerBox: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  bellCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  bellGlyph: { color: colors.accent, fontSize: 22, fontWeight: '900' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6 },
  title: { ...typography.display, fontSize: 30, lineHeight: 31, letterSpacing: -1.2, marginTop: 2 },
  subtitle: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: { color: colors.text, fontSize: 16, fontWeight: '800' },
  readAllBtn: {
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.inkBg,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readAllText: { color: colors.onDark, fontSize: 8, fontWeight: '900', letterSpacing: 1.1 },
  disabled: { opacity: 0.45 },
  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.dangerBg,
    padding: 12,
    gap: 6,
  },
  errorText: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  retryText: { color: colors.text, fontSize: 11, fontWeight: '800', textDecorationLine: 'underline' },
  emptyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 22,
    alignItems: 'center',
    gap: 8,
    ...shadow.soft,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  emptyText: { color: colors.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 15,
    ...shadow.soft,
  },
  cardUnread: { borderColor: colors.cyanBorder, backgroundColor: colors.cyanSoft },
  itemIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconUnread: { backgroundColor: colors.surface },
  itemGlyph: { color: colors.textMuted, fontSize: 16, fontWeight: '900' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  category: {
    color: colors.cyan,
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  date: { color: colors.textSubtle, fontSize: 9 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 19 },
  cardTitleRead: { fontWeight: '700' },
  cardBody: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 4 },
  primaryBtn: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingHorizontal: 22,
    paddingVertical: 14,
    marginTop: 4,
  },
  primaryBtnText: { ...typography.pillButton, fontSize: 10 },
  mutedText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    padding: 13,
  },
  prefTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  prefToggles: { flexDirection: 'row', gap: 14, marginTop: 8 },
  prefToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prefToggleLabel: { color: colors.textSubtle, fontSize: 10, fontWeight: '700' },
}));
