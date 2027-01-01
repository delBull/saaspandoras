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
import { AgoraWordmark } from '@/src/components/AgoraWordmark';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

type CategoryFilter = 'ALL' | MarketplaceCategory;

function isComingSoonCta(cta: { label?: string | null; mode?: string | null } | null | undefined): boolean {
  return cta?.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(String(cta?.label || ''));
}

export default function CatalogScreen() {
  useTheme();
  const router = useRouter();
  const { t, language } = useI18n();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [availability, setAvailability] = useState<'ALL' | 'AVAILABLE' | 'UPCOMING'>('ALL');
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
      setError(t('No fue posible cargar el marketplace en este momento.', 'Could not load the marketplace right now.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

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
      const comingSoon = isComingSoonCta(item.cta);
      if (availability === 'AVAILABLE' && comingSoon) return false;
      if (availability === 'UPCOMING' && !comingSoon) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tagline || '').toLowerCase().includes(q) ||
        item.tenantSlug.toLowerCase().includes(q)
      );
    });
  }, [listings, category, availability, query]);

  const header = (
    <View style={styles.header}>
      <BrandHeader walletLabel={t('Wallet', 'Wallet')} onWalletPress={() => router.push('/wallet')} />
      <View style={styles.eyebrowRow}>
        <View style={styles.cyanDot} />
        <Text style={styles.kickerWord}>AGORA</Text>
        <Text style={typography.eyebrow}>{t('· CATÁLOGO CURADO', '· CURATED CATALOG')}</Text>
      </View>
      <Text style={styles.heroTitle}>{t('EXPLORA EL\nECOSISTEMA.', 'EXPLORE THE\nECOSYSTEM.')}</Text>
      <Text style={styles.heroSubtitle}>
        {t(
          'Marketplace de aplicaciones, activos reales y servicios verificados. Fichas curadas con aprobación humana.',
          'Marketplace of apps, real-world assets and verified services. Listings curated with human approval.',
        )}
      </Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('Buscar app, activo o categoría...', 'Search app, asset or category...')}
        placeholderTextColor={colors.textSubtle}
        style={styles.search}
        autoCorrect={false}
        returnKeyType="search"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {([
          ['ALL', t('Todos', 'All')],
          ['AVAILABLE', t('Disponibles', 'Available')],
          ['UPCOMING', t('Próximamente', 'Coming soon')],
        ] as const).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setAvailability(key)}
            style={[styles.chip, availability === key && styles.chipActive]}
          >
            <Text style={[styles.chipText, availability === key && styles.chipTextActive]}>{label}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setCategory('ALL')}
          style={[styles.chip, category === 'ALL' && styles.chipActive]}
        >
          <Text style={[styles.chipText, category === 'ALL' && styles.chipTextActive]}>{t('Todas', 'All')}</Text>
        </Pressable>
        {categories.map((cat) => (
          <Pressable
            key={cat}
            onPress={() => setCategory(cat)}
            style={[styles.chip, category === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
              {MARKETPLACE_CATEGORY_LABELS[cat]?.[language] ?? cat}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const footer = (
    <View style={styles.footerCard}>
      <AgoraWordmark size={28} />
      <Text style={styles.footerEyebrow}>{t('PARA BUILDERS', 'FOR BUILDERS')}</Text>
      <Text style={styles.footerTitle}>{t('¿TIENES UNA APP\nO UN PROYECTO?', 'HAVE AN APP\nOR A PROJECT?')}</Text>
      <Text style={styles.footerBody}>
        {t(
          'Publica tu ficha en Agora o aplica al proceso de due diligence. Los proyectos seleccionados pasan por curación humana antes de publicarse.',
          'Publish your listing on Agora or apply to the due diligence process. Selected projects go through human curation before publishing.',
        )}
      </Text>
      <Pressable
        style={styles.primaryButton}
        onPress={() => void Linking.openURL(tenantAcquisitionUrl({ content: 'mobile_home_tenant' }))}
      >
        <Text style={styles.primaryButtonText}>{t('PUBLICAR MI PROYECTO O APP', 'PUBLISH MY PROJECT OR APP')}</Text>
      </Pressable>
      <Pressable
        style={styles.secondaryButton}
        onPress={() => void Linking.openURL(rwaApplicationUrl({ content: 'mobile_home_rwa' }))}
      >
        <Text style={styles.secondaryButtonText}>{t('ACTIVOS RWA: APLICAR A DUE DILIGENCE', 'RWA ASSETS: APPLY FOR DUE DILIGENCE')}</Text>
      </Pressable>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.emerald} />
        <Text style={styles.mutedText}>{t('Cargando marketplace...', 'Loading marketplace...')}</Text>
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
              <Text style={styles.secondaryButtonText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.mutedText}>
              {listings.length === 0
                ? t('Aún no hay apps publicadas en el marketplace.', 'No apps published in the marketplace yet.')
                : t('No hay apps que coincidan con tu búsqueda.', 'No apps match your search.')}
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
                {MARKETPLACE_CATEGORY_LABELS[item.category]?.[language] ?? item.category}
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
      <StatusBarScrim />
      <BottomNav variant="light" />
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  header: { paddingTop: 4, paddingBottom: 16, gap: 12 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cyanDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.cyan },
  kickerWord: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.1,
  },
  heroTitle: {
    ...typography.display,
    fontSize: 34,
    lineHeight: 35,
    letterSpacing: -1.4,
  },
  heroSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19, maxWidth: 340 },
  search: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 14,
    marginTop: 2,
  },
  chipsRow: { gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.inkBg, borderColor: colors.ink },
  chipText: {
    color: colors.textMuted,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  chipTextActive: { color: colors.onDark },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    marginBottom: 16,
    ...shadow.card,
  },
  cardMedia: { height: 168, backgroundColor: colors.surfaceAlt },
  cardImage: { width: '100%', height: '100%' },
  cardMediaFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inkBg,
  },
  cardMediaFallbackText: {
    color: colors.accent,
    fontSize: 30,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1,
    textTransform: 'uppercase',
    paddingHorizontal: 20,
    textAlign: 'center',
  },
  cardCategoryBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: colors.inkBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  cardCategoryText: {
    color: colors.accent,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  cardBody: { padding: 18, gap: 9 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  cardIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surfaceAlt },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  cardTenant: {
    color: colors.textSubtle,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 1,
  },
  cardDescription: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  cardFooter: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardPlatforms: {
    color: colors.textSubtle,
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  cardCta: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  footerCard: {
    marginTop: 8,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 22,
    gap: 11,
    ...shadow.card,
  },
  footerEyebrow: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.5,
  },
  footerTitle: {
    color: colors.text,
    fontSize: 24,
    lineHeight: 25,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.8,
  },
  footerBody: { color: colors.textMuted, fontSize: 12.5, lineHeight: 19 },
  primaryButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryButtonText: { ...typography.pillButton, fontSize: 10 },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.8,
  },
  aboutLink: { alignItems: 'center', paddingVertical: 6 },
  aboutLinkText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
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
}));
