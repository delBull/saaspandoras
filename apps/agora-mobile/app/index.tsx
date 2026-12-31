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
import { SymbolView } from 'expo-symbols';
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
import { colors, radius, shadow } from '@/src/theme';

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
              Agora <Text style={styles.brandMuted}>by Pandora&apos;s</Text>
            </Text>
            <Pressable style={styles.walletPill} onPress={() => router.push('/wallet')}>
              <Text style={styles.walletPillText}>
                {auth.status === 'authenticated' ? shortAddr(auth.address) : 'Wallet'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.eyebrow}>MARKETPLACE CURADO</Text>
          <Text style={styles.heroTitle}>Descubre, participa{'\n'}y crece.</Text>
          <Text style={styles.heroSubtitle}>
            Apps, activos reales y servicios verificados. Todo desde tu cuenta Agora.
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
          <Pressable
            style={styles.featuredCard}
            onPress={() => router.push(`/listing/${featured.slug}`)}
          >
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

        <View style={styles.actionsRow}>
          <QuickAction
            label="Catálogo"
            icon="square.grid.2x2.fill"
            sub={`${listings.length}`}
            onPress={() => router.push('/catalog')}
          />
          <QuickAction
            label="Ofertas"
            icon="tag.fill"
            sub={`${opportunities.length}`}
            onPress={() => router.push('/opportunities')}
          />
          <QuickAction
            label="DAOs"
            icon="building.columns.fill"
            sub={`${spaces.length}`}
            onPress={() => router.push('/governance')}
          />
          <QuickAction
            label="Wallet"
            icon="wallet.pass.fill"
            sub={auth.status === 'authenticated' ? 'PBOX' : 'Entrar'}
            onPress={() => router.push('/wallet')}
          />
        </View>

        <Pressable style={styles.hermesCard} onPress={() => router.push('/hermes')}>
          <View style={styles.hermesIcon}>
            <SymbolView name="sparkles" size={20} tintColor="#36E55C" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.hermesTitle}>Pregúntale a Hermes</Text>
            <Text style={styles.hermesSub}>
              Tu guía sobre tenants, ofertas, DAOs y PBOX. Sólo lectura.
            </Text>
          </View>
          <SymbolView name="arrow.right" size={18} tintColor="#FFFFFF" />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tenants y ofertas</Text>
          <Pressable onPress={() => router.push('/catalog')}>
            <Text style={styles.sectionLink}>Ver todo</Text>
          </Pressable>
        </View>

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
              <View style={styles.tenantFooter}>
                <Text style={styles.tenantCta}>Ver ficha</Text>
                <SymbolView name="chevron.right" size={13} tintColor={colors.emerald} />
              </View>
            </Pressable>
          ))
        )}

        <View style={styles.stepsCard}>
          <Text style={styles.stepsTitle}>Cómo funciona</Text>
          <Step number="1" title="Explora" text="Revisa tenants, ofertas y evidencia verificada." />
          <Step
            number="2"
            title="Conecta"
            text="Entra con correo, Apple o Google; tu wallet se crea sin frases semilla."
          />
          <Step
            number="3"
            title="Participa"
            text="Solicita información, reclama PBOX y participa en la gobernanza."
          />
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
          <Pressable style={styles.favoritesLink} onPress={() => router.push('/favorites')}>
            <Text style={styles.favoritesLinkText}>★ Mis favoritos guardados</Text>
          </Pressable>
        </View>
      </ScrollView>
      <BottomNav variant="light" />
    </View>
  );
}

function QuickAction({
  label,
  icon,
  sub,
  onPress,
}: {
  label: string;
  icon: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.quickItem} onPress={onPress}>
      <View style={styles.quickCircle}>
        <SymbolView name={icon as any} size={22} tintColor={colors.text} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
      <Text style={styles.quickSub}>{sub}</Text>
    </Pressable>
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
  content: { paddingHorizontal: 20, paddingBottom: 108, gap: 14 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  header: { paddingTop: 56, paddingBottom: 4, gap: 6 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.black, fontWeight: '900', fontSize: 15 },
  brandText: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  brandMuted: { color: colors.textSubtle, fontWeight: '500' },
  walletPill: {
    marginLeft: 'auto',
    backgroundColor: colors.text,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  walletPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  eyebrow: {
    color: colors.emerald,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '900',
    letterSpacing: -1.2,
  },
  heroSubtitle: { color: colors.textMuted, fontSize: 14, lineHeight: 20, maxWidth: 330 },

  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    padding: 14,
    gap: 8,
  },
  errorText: { color: colors.danger, fontSize: 12 },

  featuredCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow.card,
  },
  featuredMedia: { height: 170, backgroundColor: colors.emeraldDark },
  featuredImage: { width: '100%', height: '100%' },
  featuredFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  featuredFallbackText: { color: colors.text, fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  featuredBadge: {
    position: 'absolute',
    left: 14,
    top: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  featuredBadgeText: { color: colors.emerald, fontSize: 10, fontWeight: '800' },
  featuredBody: { padding: 16, gap: 5 },
  featuredTitle: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  featuredDesc: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  featuredCta: { color: colors.emerald, fontSize: 13, fontWeight: '700', marginTop: 4 },

  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  quickItem: { alignItems: 'center', gap: 5, width: 76 },
  quickCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  quickLabel: { color: colors.text, fontSize: 12, fontWeight: '700' },
  quickSub: { color: colors.textSubtle, fontSize: 10 },

  hermesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.black,
    borderRadius: radius.xl,
    padding: 16,
  },
  hermesIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1C1C20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hermesTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  hermesSub: { color: '#A1A1AA', fontSize: 11, lineHeight: 16, marginTop: 2 },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  sectionLink: { color: colors.emerald, fontSize: 12, fontWeight: '700' },

  tenantCard: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    ...shadow.card,
  },
  tenantTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tenantName: { color: colors.text, fontSize: 17, fontWeight: '800' },
  tenantTagline: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  tenantPrice: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  chipText: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  tenantFooter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
    marginTop: 4,
  },
  stepsTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  stepRow: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.emeraldDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { color: colors.emerald, fontSize: 12, fontWeight: '800' },
  stepTitle: { color: colors.text, fontSize: 13, fontWeight: '700' },
  stepText: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 1 },

  footerCard: {
    marginTop: 4,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
  },
  footerTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  footerBody: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  primaryButton: {
    backgroundColor: colors.black,
    borderRadius: radius.full,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.full,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  favoritesLink: { alignItems: 'center', paddingVertical: 4 },
  favoritesLinkText: { color: colors.textSubtle, fontSize: 11, fontWeight: '600' },
});
