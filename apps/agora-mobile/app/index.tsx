import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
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
  rwaApplicationUrl,
  tenantAcquisitionUrl,
  type MarketplaceListingDto,
} from '@saasfly/shared/marketplace';
import {
  fetchCatalog,
  fetchGovernance,
  PRODUCT_NATURE_LABELS,
  VERIFICATION_LABELS,
  type CatalogItem,
  type GovernanceSpace,
} from '@/src/api/agora';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { AGORA_API_BASE_URL } from '@/src/config';
import { BottomNav } from '@/src/components/BottomNav';
import { colors, radius } from '@/src/theme';

function shortAddr(value: string | null): string {
  if (!value) return '';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const auth = useAgoraAuth();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [spaces, setSpaces] = useState<GovernanceSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [listingsRes, catalogRes, govRes] = await Promise.allSettled([
        fetchMarketplaceListings({ baseUrl: AGORA_API_BASE_URL }),
        fetchCatalog(),
        fetchGovernance(),
      ]);
      if (listingsRes.status === 'fulfilled') {
        setListings(Array.isArray(listingsRes.value.items) ? listingsRes.value.items : []);
      } else {
        setError('No fue posible cargar el marketplace en este momento.');
      }
      setCatalog(catalogRes.status === 'fulfilled' ? catalogRes.value : []);
      setSpaces(govRes.status === 'fulfilled' ? govRes.value.spaces : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const featured = listings[0] ?? null;
  const opportunities = useMemo(
    () =>
      catalog.filter(
        (item) =>
          item.vertical === 'RWA_REAL_ESTATE' ||
          item.productNature === 'FRACTIONAL_RIGHT' ||
          item.productNature === 'MEMBERSHIP_PASS' ||
          item.productNature === 'PRODUCT_OFFER',
      ),
    [catalog],
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.emerald} />
        <Text style={styles.mutedText}>Cargando Agora…</Text>
      </View>
    );
  }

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
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>A</Text>
            </View>
            <Text style={styles.brandText}>
              Agora <Text style={styles.brandMuted}>— By Pandora&apos;s</Text>
            </Text>
            <Pressable style={styles.walletPill} onPress={() => router.push('/wallet')}>
              <Text style={styles.walletPillText}>
                {auth.status === 'authenticated' ? shortAddr(auth.address) : 'Wallet'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.heroTitle}>Descubre. Participa. Crece.</Text>
          <Text style={styles.heroSubtitle}>
            Apps, activos reales y servicios verificados. Recompensas de utilidad y gobernanza,
            todo desde tu cuenta Agora.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : null}

        {featured ? (
          <Pressable style={styles.featuredCard} onPress={() => router.push(`/listing/${featured.slug}`)}>
            <View style={styles.featuredMedia}>
              {featured.coverUrl && featured.coverUrl.startsWith('https://') ? (
                <Image source={{ uri: featured.coverUrl }} style={styles.featuredImage} />
              ) : (
                <View style={styles.featuredFallback}>
                  <Text style={styles.featuredFallbackText}>{featured.title}</Text>
                </View>
              )}
              <View style={styles.featuredBadge}>
                <Text style={styles.featuredBadgeText}>
                  {MARKETPLACE_CATEGORY_LABELS[featured.category]?.es ?? featured.category}
                </Text>
              </View>
            </View>
            <View style={styles.featuredBody}>
              <Text style={styles.featuredTitle}>{featured.title}</Text>
              <Text style={styles.featuredDesc} numberOfLines={2}>
                {featured.tagline || featured.description}
              </Text>
              <Text style={styles.featuredCta}>{featured.cta.label} →</Text>
            </View>
          </Pressable>
        ) : null}

        <Text style={styles.sectionTitle}>Explora</Text>
        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => router.push('/catalog')}>
            <Text style={styles.quickGlyph}>◫</Text>
            <Text style={styles.quickTitle}>Catálogo</Text>
            <Text style={styles.quickSub}>
              {listings.length} {listings.length === 1 ? 'ficha publicada' : 'fichas publicadas'}
            </Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/opportunities')}>
            <Text style={styles.quickGlyph}>◇</Text>
            <Text style={styles.quickTitle}>Ofertas</Text>
            <Text style={styles.quickSub}>
              {opportunities.length} {opportunities.length === 1 ? 'oportunidad' : 'oportunidades'}
            </Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/governance')}>
            <Text style={styles.quickGlyph}>△</Text>
            <Text style={styles.quickTitle}>DAOs</Text>
            <Text style={styles.quickSub}>
              {spaces.length} {spaces.length === 1 ? 'espacio' : 'espacios'} de gobernanza
            </Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/wallet')}>
            <Text style={styles.quickGlyph}>▣</Text>
            <Text style={styles.quickTitle}>Mi Wallet</Text>
            <Text style={styles.quickSub}>
              {auth.status === 'authenticated' ? 'Ver mi PBOX' : 'Entrar sin fricción'}
            </Text>
          </Pressable>
        </View>

        <Pressable style={styles.hermesCard} onPress={() => router.push('/hermes')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hermesTitle}>Hermes · tu guía en Agora</Text>
            <Text style={styles.hermesSub}>
              Pregunta por tenants, ofertas, DAOs o PBOX. Sólo lectura; no ejecuta pagos.
            </Text>
          </View>
          <Text style={styles.hermesArrow}>→</Text>
        </Pressable>

        <Pressable style={styles.favoritesLink} onPress={() => router.push('/favorites')}>
          <Text style={styles.favoritesLinkText}>★ Ver mis favoritos guardados</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>Tenants y ofertas</Text>
        {catalog.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.mutedText}>Aún no hay tenants publicados.</Text>
          </View>
        ) : (
          catalog.map((item) => (
            <Pressable
              key={item.id}
              style={styles.tenantCard}
              onPress={() => router.push(`/listing/${item.slug}`)}
            >
              <View style={styles.tenantTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tenantName}>{item.tenantName}</Text>
                  <Text style={styles.tenantTagline} numberOfLines={1}>
                    {item.tagline || item.title}
                  </Text>
                </View>
                <Text style={styles.tenantPrice}>{item.pricing.formatted}</Text>
              </View>
              <View style={styles.chipsRow}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{PRODUCT_NATURE_LABELS[item.productNature]}</Text>
                </View>
                {item.verificationFlags.slice(0, 2).map((flag) => (
                  <View key={flag} style={styles.chip}>
                    <Text style={styles.chipText}>{VERIFICATION_LABELS[flag]}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.tenantCta}>Ver ficha y participar →</Text>
            </Pressable>
          ))
        )}

        <Text style={styles.sectionTitle}>Cómo funciona</Text>
        <View style={styles.stepsCard}>
          <Step number="1" title="Explora" text="Revisa tenants, ofertas y evidencia verificada." />
          <Step number="2" title="Conecta" text="Entra con correo, Apple o Google; tu wallet se crea sin frases semilla." />
          <Step number="3" title="Participa" text="Solicita información, reclama PBOX y participa en la gobernanza." />
        </View>

        <View style={styles.footerCard}>
          <Text style={styles.footerTitle}>¿Tienes una app o un proyecto?</Text>
          <Text style={styles.footerBody}>
            Publica tu ficha en Agora o aplica al proceso de due diligence. La curación es humana
            antes de publicar.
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
        </View>
      </ScrollView>
      <BottomNav variant="dark" />
    </View>
  );
}

function Step({ number, title, text }: { number: string; title: string; text: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingBottom: 96, gap: 12 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  header: { paddingTop: 56, paddingBottom: 8, gap: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.bg, fontWeight: '900', fontSize: 14 },
  brandText: { color: colors.text, fontSize: 15, fontWeight: '800' },
  brandMuted: { color: colors.textSubtle, fontWeight: '400' },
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
  heroTitle: { color: colors.white, fontSize: 30, fontWeight: '900', letterSpacing: -0.8, marginTop: 10 },
  heroSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },

  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#7f1d1d',
    backgroundColor: colors.dangerBg,
    padding: 14,
    gap: 8,
  },
  errorText: { color: colors.danger, fontSize: 12 },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  primaryButton: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.bg, fontSize: 13, fontWeight: '800' },

  featuredCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  featuredMedia: { height: 150, backgroundColor: colors.surfaceAlt },
  featuredImage: { width: '100%', height: '100%' },
  featuredFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  featuredFallbackText: { color: colors.textSubtle, fontSize: 22, fontWeight: '800' },
  featuredBadge: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: 'rgba(5,5,8,0.72)',
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  featuredBadgeText: { color: colors.emerald, fontSize: 10, fontWeight: '700' },
  featuredBody: { padding: 14, gap: 6 },
  featuredTitle: { color: colors.white, fontSize: 18, fontWeight: '800' },
  featuredDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  featuredCta: { color: colors.emerald, fontSize: 12, fontWeight: '700', marginTop: 2 },

  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 10 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    width: '48%',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 4,
  },
  quickGlyph: { color: colors.emerald, fontSize: 20, fontWeight: '800' },
  quickTitle: { color: colors.white, fontSize: 14, fontWeight: '700' },
  quickSub: { color: colors.textSubtle, fontSize: 11 },
  hermesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    padding: 14,
  },
  hermesTitle: { color: colors.emerald, fontSize: 14, fontWeight: '800' },
  hermesSub: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  hermesArrow: { color: colors.emerald, fontSize: 20, fontWeight: '800' },
  favoritesLink: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  favoritesLinkText: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },

  tenantCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
  },
  tenantTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tenantName: { color: colors.white, fontSize: 16, fontWeight: '800' },
  tenantTagline: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  tenantPrice: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  tenantCta: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
  },
  mutedText: { color: colors.textMuted, fontSize: 13 },

  stepsCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 14,
  },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.emeraldDark,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { color: colors.emerald, fontSize: 12, fontWeight: '800' },
  stepTitle: { color: colors.white, fontSize: 13, fontWeight: '700' },
  stepText: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 1 },

  footerCard: {
    marginTop: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 10,
  },
  footerTitle: { color: colors.white, fontSize: 16, fontWeight: '700' },
  footerBody: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
});
