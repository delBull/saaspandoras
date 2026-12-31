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
import { getFavoriteSlugs } from '@/src/storage/favorites';
import { colors, radius } from '@/src/theme';

export default function FavoritesScreen() {
  const router = useRouter();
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
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus favoritos.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
        <View style={styles.header}>
          <Text style={styles.title}>Mis favoritos</Text>
          <Text style={styles.subtitle}>Fichas que guardaste en este dispositivo.</Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
          </View>
        ) : error ? (
          <View style={styles.emptyBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Aún no tienes favoritos</Text>
            <Text style={styles.mutedText}>
              Abre una ficha del catálogo y toca “Guardar” para verla aquí.
            </Text>
            <Pressable style={styles.secondaryButton} onPress={() => router.push('/catalog')}>
              <Text style={styles.secondaryButtonText}>Explorar catálogo</Text>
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
                    {MARKETPLACE_CATEGORY_LABELS[item.category]?.es ?? item.category}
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
              <Text style={styles.cardCta}>Ver ficha →</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      <BottomNav variant="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingBottom: 96, gap: 12 },
  header: { paddingTop: 56, paddingBottom: 4, gap: 6 },
  title: { color: colors.white, fontSize: 28, fontWeight: '900', letterSpacing: -0.7 },
  subtitle: { color: colors.textMuted, fontSize: 13 },
  centerBox: { alignItems: 'center', paddingVertical: 40 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', gap: 10 },
  cardCategory: {
    color: colors.emerald,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cardTitle: { color: colors.white, fontSize: 16, fontWeight: '800', marginTop: 2 },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  thumb: { width: 64, height: 64, borderRadius: radius.md },
  cardCta: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 22,
    gap: 10,
    alignItems: 'center',
  },
  emptyTitle: { color: colors.text, fontSize: 13, fontWeight: '700' },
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
});
