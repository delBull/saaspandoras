import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  fetchMarketplaceListings,
  MARKETPLACE_CATEGORY_LABELS,
  type MarketplaceListingDto,
} from '@saasfly/shared/marketplace';
import { AGORA_API_BASE_URL } from '@/src/config';
import { BottomNav } from '@/src/components/BottomNav';
import { AgoraWordmark } from '@/src/components/AgoraWordmark';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { getFavoriteSlugs } from '@/src/storage/favorites';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

export default function FavoritesScreen() {
  useTheme();
  const router = useRouter();
  const { t, language } = useI18n();
  const [items, setItems] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [favs, listings] = await Promise.all([
        getFavoriteSlugs(),
        fetchMarketplaceListings({ baseUrl: AGORA_API_BASE_URL }),
      ]);
      const all = Array.isArray(listings.items) ? listings.items : [];
      setItems(all.filter((item) => favs.includes(item.slug)));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar tus favoritos.', 'Could not load your favorites.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={colors.emerald}
          />
        }
      >
        <BrandHeader right={<View />} />
        <View style={styles.header}>
          <View style={styles.kickerRow}>
            <Text style={styles.kickerWord}>AGORA</Text>
            <Text style={typography.eyebrow}>{t('· GUARDADOS', '· SAVED')}</Text>
          </View>
          <Text style={styles.title}>{t('MIS FAVORITOS', 'MY FAVORITES')}</Text>
          <Text style={styles.subtitle}>{t('Fichas que guardaste en este dispositivo.', 'Listings you saved on this device.')}</Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
          </View>
        ) : error ? (
          <View style={styles.emptyBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>{t('Aún no tienes favoritos', 'You have no favorites yet')}</Text>
            <Text style={styles.mutedText}>
              {t(
                'Abre una ficha del catálogo y toca “Guardar” para verla aquí.',
                'Open a catalog listing and tap “Save” to see it here.',
              )}
            </Text>
            <Pressable style={styles.secondaryButton} onPress={() => router.push('/catalog')}>
              <Text style={styles.secondaryButtonText}>{t('Explorar catálogo', 'Explore catalog')}</Text>
            </Pressable>
          </View>
        ) : (
          items.map((item) => (
            <Pressable
              key={item.id}
              style={styles.card}
              onPress={() => router.push(`/listing/${item.slug}`)}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardCategory}>
                    {MARKETPLACE_CATEGORY_LABELS[item.category]?.[language] ?? item.category}
                  </Text>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.tagline || item.description}
                  </Text>
                </View>
                {item.coverUrl && item.coverUrl.startsWith('https://') ? (
                  <Image source={{ uri: item.coverUrl }} style={styles.thumb} />
                ) : null}
              </View>
              <Text style={styles.cardCta}>{t('Ver ficha →', 'View listing →')}</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      <StatusBarScrim />
      <BottomNav variant="light" />
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140, gap: 14 },
  header: { paddingTop: 4, paddingBottom: 4, gap: 8 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kickerWord: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.1,
  },
  title: { ...typography.display, fontSize: 34, lineHeight: 35, letterSpacing: -1.4 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  centerBox: { alignItems: 'center', paddingVertical: 40 },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    gap: 10,
    ...shadow.card,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardCategory: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: 1.3,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.4,
    marginTop: 3,
  },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  thumb: { width: 68, height: 68, borderRadius: 18 },
  cardCta: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 22,
    gap: 10,
    alignItems: 'center',
  },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '900', fontStyle: 'italic' },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  errorText: { color: colors.danger, fontSize: 12 },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  secondaryButtonText: { color: colors.text, fontSize: 12, fontWeight: '600' },
}));
