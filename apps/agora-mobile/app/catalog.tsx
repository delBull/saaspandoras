import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  fetchMarketplaceListings,
  MARKETPLACE_CATEGORY_LABELS,
  rwaApplicationUrl,
  tenantAcquisitionUrl,
  type MarketplaceCategory,
  type MarketplaceListingDto,
} from '@saasfly/shared/marketplace';
import { AGORA_API_BASE_URL } from '@/src/config';
import { BottomNav } from '@/src/components/BottomNav';
import { colors, radius } from '@/src/theme';

type CategoryFilter = 'ALL' | MarketplaceCategory;

export default function CatalogScreen() {
  const router = useRouter();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [query, setQuery] = useState('');

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchMarketplaceListings({ baseUrl: AGORA_API_BASE_URL });
      setListings(Array.isArray(data.items) ? data.items : []);
    } catch {
      setListings([]);
      setError('No fue posible cargar el marketplace en este momento.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set<MarketplaceCategory>();
    for (const item of listings) set.add(item.category);
    return Array.from(set);
  }, [listings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tagline || '').toLowerCase().includes(q) ||
        item.tenantSlug.toLowerCase().includes(q)
      );
    });
  }, [listings, category, query]);

  const header = (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>A</Text>
        </View>
        <Text style={styles.brandText}>
          Agora <Text style={styles.brandMuted}>— By Pandora&apos;s</Text>
        </Text>
        <Pressable style={styles.walletPill} onPress={() => router.push('/wallet')}>
          <Text style={styles.walletPillText}>Wallet</Text>
        </Pressable>
      </View>
      <Text style={styles.heroTitle}>Descubre el ecosistema</Text>
      <Text style={styles.heroSubtitle}>
        Marketplace de aplicaciones, activos reales y servicios verificados. Fichas curadas con
        aprobación humana.
      </Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar app, activo o categoría..."
        placeholderTextColor={colors.textSubtle}
        style={styles.search}
        autoCorrect={false}
        returnKeyType="search"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        <Pressable
          onPress={() => setCategory('ALL')}
          style={[styles.chip, category === 'ALL' && styles.chipActive]}
        >
          <Text style={[styles.chipText, category === 'ALL' && styles.chipTextActive]}>Todas</Text>
        </Pressable>
        {categories.map((cat) => (
          <Pressable
            key={cat}
            onPress={() => setCategory(cat)}
            style={[styles.chip, category === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
              {MARKETPLACE_CATEGORY_LABELS[cat]?.es ?? cat}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const footer = (
    <View style={styles.footerCard}>
      <Text style={styles.footerTitle}>¿Tienes una app o un proyecto?</Text>
      <Text style={styles.footerBody}>
        Publica tu ficha en Agora o aplica al proceso de due diligence. Los proyectos seleccionados
        pasan por curación humana antes de publicarse.
      </Text>
      <Pressable
        style={styles.primaryButton}
        onPress={() => void Linking.openURL(tenantAcquisitionUrl({ content: 'mobile_home_tenant' }))}
      >
        <Text style={styles.primaryButtonText}>Publicar mi proyecto o app</Text>
      </Pressable>
      <Pressable
        style={styles.secondaryButton}
        onPress={() => void Linking.openURL(rwaApplicationUrl({ content: 'mobile_home_rwa' }))}
      >
        <Text style={styles.secondaryButtonText}>Activos RWA: aplicar a due diligence</Text>
      </Pressable>
      <Pressable style={styles.aboutLink} onPress={() => router.push('/about')}>
        <Text style={styles.aboutLinkText}>Acerca de Agora y PBOX</Text>
      </Pressable>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.emerald} />
        <Text style={styles.mutedText}>Cargando marketplace...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={error ? [] : filtered}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={
        error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.mutedText}>
              {listings.length === 0
                ? 'Aún no hay apps publicadas en el marketplace.'
                : 'No hay apps que coincidan con tu búsqueda.'}
            </Text>
          </View>
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={colors.emerald}
        />
      }
      renderItem={({ item }) => (
        <Pressable style={styles.card} onPress={() => router.push(`/listing/${item.slug}`)}>
          <View style={styles.cardMedia}>
            {(item.coverUrl && item.coverUrl.startsWith('https://')) ||
            (item.iconUrl && item.iconUrl.startsWith('https://')) ? (
              <Image
                source={{ uri: (item.coverUrl || item.iconUrl || '').toString() }}
                style={styles.cardImage}
              />
            ) : (
              <View style={styles.cardMediaFallback}>
                <Text style={styles.cardMediaFallbackText}>{item.title}</Text>
              </View>
            )}
            <View style={styles.cardCategoryBadge}>
              <Text style={styles.cardCategoryText}>
                {MARKETPLACE_CATEGORY_LABELS[item.category]?.es ?? item.category}
              </Text>
            </View>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardTitleRow}>
              {item.iconUrl && item.iconUrl.startsWith('https://') ? (
                <Image source={{ uri: item.iconUrl }} style={styles.cardIcon} />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardTenant} numberOfLines={1}>
                  /{item.tenantSlug}
                </Text>
              </View>
            </View>
            <Text style={styles.cardDescription} numberOfLines={2}>
              {item.tagline || item.description}
            </Text>
            <View style={styles.cardFooter}>
              <Text style={styles.cardPlatforms}>
                {item.platforms.length > 0 ? item.platforms.join(' · ') : 'web'}
              </Text>
              <Text style={styles.cardCta}>{item.cta.label} →</Text>
            </View>
          </View>
        </Pressable>
      )}
      />
      <BottomNav variant="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingBottom: 96 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  header: { paddingTop: 56, paddingBottom: 14, gap: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.black, fontWeight: '900', fontSize: 15 },
  brandText: { color: colors.text, fontWeight: '800', fontSize: 16 },
  brandMuted: { color: colors.textSubtle, fontWeight: '400' },
  heroTitle: { color: colors.white, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  heroSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
  },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.emeraldDark, borderColor: colors.emeraldBorder },
  chipText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: colors.emerald },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    marginBottom: 14,
  },
  cardMedia: { height: 148, backgroundColor: colors.surfaceAlt },
  cardImage: { width: '100%', height: '100%' },
  cardMediaFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.emeraldDark },
  cardMediaFallbackText: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  cardCategoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(5,5,8,0.85)',
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  cardCategoryText: { color: colors.emerald, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  cardBody: { padding: 14, gap: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surfaceAlt },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardTenant: { color: colors.textSubtle, fontSize: 11 },
  cardDescription: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  cardFooter: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardPlatforms: { color: colors.textSubtle, fontSize: 11 },
  cardCta: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  walletPill: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  walletPillText: { color: colors.emerald, fontSize: 11, fontWeight: '700' },
  footerCard: {
    marginTop: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 10,
  },
  footerTitle: { color: colors.white, fontSize: 16, fontWeight: '700' },
  footerBody: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  primaryButton: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.onAccent, fontSize: 13, fontWeight: '800' },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  aboutLink: { alignItems: 'center', paddingVertical: 4 },
  aboutLinkText: { color: colors.textSubtle, fontSize: 12, textDecorationLine: 'underline' },
  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#7f1d1d',
    backgroundColor: colors.dangerBg,
    padding: 16,
    gap: 10,
  },
  errorText: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 28,
    alignItems: 'center',
  },
  mutedText: { color: colors.textMuted, fontSize: 13 },
});
