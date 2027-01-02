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
import { Redirect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
  PRODUCT_NATURE_LABELS_EN,
  VERIFICATION_LABELS,
  VERIFICATION_LABELS_EN,
  type CatalogItem,
  type GovernanceSpace,
} from '@/src/api/agora';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { AGORA_API_BASE_URL } from '@/src/config';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { useI18n } from '@/src/i18n';
import { hasSeenOnboarding } from '@/src/onboarding/storage';
import { useCurrency } from '@/src/currency/useCurrency';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

function shortAddr(value: string | null): string {
  if (!value) return '';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

function isComingSoonCta(cta: { label?: string | null; mode?: string | null } | null | undefined): boolean {
  return cta?.mode === 'REQUEST_ACCESS' && /pr[oó]ximamente|coming soon/i.test(String(cta?.label || ''));
}

export default function HomeScreen() {
  useTheme();
  const router = useRouter();
  const auth = useAgoraAuth();
  const { t, language, isEnglish } = useI18n();
  const { formatPrice } = useCurrency();
  const [listings, setListings] = useState<MarketplaceListingDto[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [spaces, setSpaces] = useState<GovernanceSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    let active = true;
    hasSeenOnboarding()
      .then((seen) => {
        if (!active) return;
        setShowOnboarding(!seen);
      })
      .finally(() => {
        if (active) setOnboardingChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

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
        setError(t('No fue posible cargar el marketplace en este momento.', 'Could not load the marketplace right now.'));
      }
      setCatalog(catalogRes.status === 'fulfilled' ? catalogRes.value : []);
      setSpaces(govRes.status === 'fulfilled' ? govRes.value.spaces : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const featured = listings.find((l) => l.featured) ?? listings[0] ?? null;
  const upcomingListings = listings.filter((l) => isComingSoonCta(l.cta));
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

  if (!onboardingChecked) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.cyan} />
      </View>
    );
  }

  if (showOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.cyan} />
        <Text style={styles.mutedText}>{t('Cargando Agora…', 'Loading Agora…')}</Text>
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
            tintColor={colors.cyan}
          />
        }
      >
        <BrandHeader
          showWordmark={false}
          walletLabel={auth.status === 'authenticated' ? shortAddr(auth.address) : t('Wallet', 'Wallet')}
          onWalletPress={() => router.push('/wallet')}
        />

        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.eyebrowRow}>
                <View style={styles.cyanDot} />
                <Text style={typography.eyebrow}>{t('MARKETPLACE CURADO', 'CURATED MARKETPLACE')}</Text>
              </View>
              <Text style={styles.heroTitle}>
                {t('DESCUBRE,\nPARTICIPA\nY CRECE.', 'DISCOVER,\nJOIN IN\nAND GROW.')}
              </Text>
            </View>
            <Image source={require('../assets/mascot.png')} style={styles.heroMascot} resizeMode="contain" />
          </View>
          <Text style={styles.heroSubtitle}>
            {t(
              'Apps, activos reales y servicios verificados. Todo desde tu cuenta Agora.',
              'Curated apps, real-world assets and verified services. All from your Agora account.',
            )}
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => void load()}>
              <Text style={styles.retryButtonText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          style={styles.featuredCard}
          onPress={() => (featured ? router.push(`/listing/${featured.slug}`) : router.push('/catalog'))}
        >
          {featured?.coverUrl && featured.coverUrl.startsWith('https://') ? (
            <Image source={{ uri: featured.coverUrl }} style={styles.featuredImage} />
          ) : (
            <View style={styles.featuredFallback}>
              <View style={styles.featuredFallbackGlowA} />
              <View style={styles.featuredFallbackGlowB} />
            </View>
          )}
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
            <Defs>
              <LinearGradient id="heroFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#09090B" stopOpacity="0.15" />
                <Stop offset="0.5" stopColor="#09090B" stopOpacity="0.45" />
                <Stop offset="1" stopColor="#09090B" stopOpacity="0.95" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroFade)" />
          </Svg>

          <View style={styles.featuredTop}>
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>
                {featured
                  ? MARKETPLACE_CATEGORY_LABELS[featured.category]?.[language] ?? featured.category
                  : t('DESTACADO', 'FEATURED')}
              </Text>
            </View>
            <View style={styles.featuredArrow}>
              <SymbolView
                name="arrow.up.right"
                size={15}
                tintColor={colors.onDark}
                fallback={<Text style={{ color: colors.onDark }}>↗</Text>}
              />
            </View>
          </View>

          <View style={styles.featuredBottom}>
            <Text style={styles.featuredTitle} numberOfLines={2}>
              {featured ? featured.title : 'APPS Y PROYECTOS CURADOS'}
            </Text>
            <Text style={styles.featuredDesc} numberOfLines={2}>
              {featured
                ? featured.tagline || featured.description
                : t(
                    'Explora el catálogo de Agora y encuentra tu próxima oportunidad.',
                    'Explore the Agora catalog and find your next opportunity.',
                  )}
            </Text>
            <Text style={styles.featuredCta}>
              {(featured ? featured.cta.label : t('Explorar catálogo', 'Explore catalog')).toUpperCase()}
            </Text>
          </View>
        </Pressable>

        <View style={styles.sectionHeaderRow}>
          <Text style={typography.sectionTitle}>{t('ACCESOS DIRECTOS', 'QUICK ACCESS')}</Text>
        </View>

        <View style={styles.grid}>
          <QuickCard
            label={t('Catálogo', 'Catalog')}
            sub={isEnglish
              ? `${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}`
              : `${listings.length} ${listings.length === 1 ? 'ficha' : 'fichas'}`}
            icon="square.grid.2x2.fill"
            onPress={() => router.push('/catalog')}
          />
          <QuickCard
            label={t('Ofertas', 'Offers')}
            sub={isEnglish
              ? `${opportunities.length} ${opportunities.length === 1 ? 'active' : 'active'}`
              : `${opportunities.length} ${opportunities.length === 1 ? 'activa' : 'activas'}`}
            icon="tag.fill"
            onPress={() => router.push('/opportunities')}
          />
          <QuickCard
            label="DAOs"
            sub={isEnglish
              ? `${spaces.length} ${spaces.length === 1 ? 'space' : 'spaces'}`
              : `${spaces.length} ${spaces.length === 1 ? 'espacio' : 'espacios'}`}
            icon="building.columns.fill"
            onPress={() => router.push('/governance')}
          />
          <QuickCard
            label="Wallet"
            sub={auth.status === 'authenticated' ? 'PBOX' : t('Entrar', 'Sign in')}
            icon="wallet.pass.fill"
            onPress={() => router.push('/wallet')}
          />
        </View>

        <Pressable style={styles.hermesCard} onPress={() => router.push('/hermes')}>
          <View style={styles.hermesGlow} />
          <View style={styles.hermesIcon}>
            <SymbolView
              name="sparkles"
              size={20}
              tintColor={colors.cyan}
              fallback={<Text style={{ color: colors.cyan }}>✦</Text>}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.hermesTitle}>HERMES</Text>
            <Text style={styles.hermesSub}>
              {t(
                'Tu guía sobre tenants, ofertas, DAOs y PBOX. Sólo lectura.',
                'Your guide to tenants, offers, DAOs and PBOX. Read-only.',
              )}
            </Text>
          </View>
          <View style={styles.hermesChevron}>
            <SymbolView
              name="chevron.right"
              size={14}
              tintColor={colors.onDark}
              fallback={<Text style={{ color: colors.onDark }}>›</Text>}
            />
          </View>
        </Pressable>

        <View style={styles.sectionHeaderRow}>
          <Text style={typography.sectionTitle}>{t('TENANTS Y OFERTAS', 'TENANTS & OFFERS')}</Text>
          <Pressable onPress={() => router.push('/catalog')} hitSlop={6}>
            <Text style={styles.sectionLink}>{t('VER TODO', 'VIEW ALL')}</Text>
          </Pressable>
        </View>

        {catalog.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.mutedText}>{t('Aún no hay tenants publicados.', 'No published tenants yet.')}</Text>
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
                  <Text style={styles.tenantName} numberOfLines={1}>
                    {item.tenantName}
                  </Text>
                  <Text style={styles.tenantTagline} numberOfLines={1}>
                    {item.tagline || item.title}
                  </Text>
                </View>
                <View style={styles.pricePill}>
                  <Text style={styles.priceText}>{formatPrice(item.pricing)}</Text>
                </View>
              </View>
              <View style={styles.chipsRow}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    {isEnglish
                      ? PRODUCT_NATURE_LABELS_EN[item.productNature]
                      : PRODUCT_NATURE_LABELS[item.productNature]}
                  </Text>
                </View>
                {item.verificationFlags.slice(0, 2).map((flag) => (
                  <View key={flag} style={styles.chip}>
                    <Text style={styles.chipText}>
                      {isEnglish ? VERIFICATION_LABELS_EN[flag] : VERIFICATION_LABELS[flag]}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={styles.tenantFooter}>
                <Text style={styles.tenantCta}>{t('VER FICHA', 'VIEW LISTING')}</Text>
                <View style={styles.tenantChevron}>
                  <SymbolView
                    name="chevron.right"
                    size={11}
                    tintColor={colors.ink}
                    fallback={<Text style={{ color: colors.ink }}>›</Text>}
                  />
                </View>
              </View>
            </Pressable>
          ))
        )}

        {upcomingListings.length > 0 ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={typography.sectionTitle}>{t('PRÓXIMOS LANZAMIENTOS', 'UPCOMING LAUNCHES')}</Text>
            </View>
            {upcomingListings.map((item) => (
              <Pressable
                key={item.id}
                style={styles.upcomingRow}
                onPress={() => router.push(`/listing/${item.slug}`)}
              >
                {item.coverUrl && item.coverUrl.startsWith('https://') ? (
                  <Image source={{ uri: item.coverUrl }} style={styles.upcomingThumb} />
                ) : (
                  <View style={styles.upcomingThumbFallback}>
                    <Text style={styles.upcomingThumbText}>{item.title.slice(0, 1)}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.upcomingTop}>
                    <Text style={styles.upcomingTitle} numberOfLines={1}>{item.title}</Text>
                    <View style={styles.upcomingBadge}>
                      <Text style={styles.upcomingBadgeText}>{t('PRÓXIMAMENTE', 'COMING SOON')}</Text>
                    </View>
                  </View>
                  <Text style={styles.upcomingTagline} numberOfLines={2}>
                    {item.tagline || item.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </>
        ) : null}

        <View style={styles.stepsCard}>
          <Text style={typography.sectionTitle}>{t('CÓMO FUNCIONA', 'HOW IT WORKS')}</Text>
          <Step
            number="1"
            title={t('EXPLORA', 'EXPLORE')}
            text={t(
              'Revisa tenants, ofertas y evidencia verificada.',
              'Browse tenants, offers and verified evidence.',
            )}
          />
          <Step
            number="2"
            title={t('CONECTA', 'CONNECT')}
            text={t(
              'Entra con correo, Apple o Google; tu wallet se crea sin frases semilla.',
              'Sign in with email, Apple or Google; your wallet is created without seed phrases.',
            )}
          />
          <Step
            number="3"
            title={t('PARTICIPA', 'PARTICIPATE')}
            text={t(
              'Solicita información, reclama PBOX y participa en la gobernanza.',
              'Request information, claim PBOX and take part in governance.',
            )}
          />
        </View>

        <View style={styles.footerCard}>
          <Text style={styles.footerEyebrow}>{t('PARA BUILDERS', 'FOR BUILDERS')}</Text>
          <Text style={styles.footerTitle}>{t('¿TIENES UNA APP\nO UN PROYECTO?', 'HAVE AN APP\nOR A PROJECT?')}</Text>
          <Text style={styles.footerBody}>
            {t(
              'Publica tu ficha en Agora o aplica al proceso de due diligence. La curación es humana antes de publicar.',
              'Publish your listing on Agora or apply to the due diligence process. Curation is human before publishing.',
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
          <Pressable style={styles.favoritesLink} onPress={() => router.push('/favorites')}>
            <Text style={styles.favoritesLinkText}>{t('★ MIS FAVORITOS GUARDADOS', '★ MY SAVED FAVORITES')}</Text>
          </Pressable>
        </View>
      </ScrollView>
      <StatusBarScrim />
    </View>
  );
}

function QuickCard({
  label,
  sub,
  icon,
  onPress,
}: {
  label: string;
  sub: string;
  icon: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.quickCard} onPress={onPress}>
      <View style={styles.quickIcon}>
        <SymbolView
          name={icon as any}
          size={22}
          tintColor={colors.ink}
          fallback={<Text style={styles.quickGlyph}>◆</Text>}
        />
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

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140, gap: 18 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  hero: { gap: 10, paddingTop: 4 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  heroMascot: { width: 88, height: 88, marginTop: 8 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cyanDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.cyan },
  heroTitle: {
    ...typography.display,
    fontSize: 38,
    lineHeight: 39,
    letterSpacing: -1.6,
  },
  heroSubtitle: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 330,
    marginTop: 2,
  },

  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    padding: 16,
    gap: 10,
  },
  errorText: { color: colors.danger, fontSize: 12 },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.inkBg,
    borderRadius: radius.full,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryButtonText: { ...typography.pillButton, fontSize: 9 },

  featuredCard: {
    height: 232,
    borderRadius: radius.card,
    backgroundColor: colors.inkBg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.inkSoft,
    ...shadow.card,
  },
  featuredImage: { width: '100%', height: '100%' },
  featuredFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F0F12',
  },
  featuredFallbackGlowA: {
    position: 'absolute',
    left: -40,
    top: -50,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.accent,
    opacity: 0.22,
  },
  featuredFallbackGlowB: {
    position: 'absolute',
    right: -30,
    bottom: -70,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.cyan,
    opacity: 0.20,
  },
  featuredTop: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featuredBadge: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  featuredBadgeText: {
    color: colors.ink,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  featuredArrow: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredBottom: { position: 'absolute', left: 20, right: 20, bottom: 20, gap: 5 },
  featuredTitle: {
    color: colors.onDark,
    fontSize: 25,
    lineHeight: 27,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.9,
    textTransform: 'uppercase',
  },
  featuredDesc: { color: 'rgba(255,255,255,0.72)', fontSize: 12, lineHeight: 17 },
  featuredCta: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.7,
    marginTop: 3,
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sectionLink: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.3,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
    ...shadow.soft,
  },
  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGlyph: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  quickLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.1,
    textTransform: 'uppercase',
  },
  quickSub: {
    color: colors.textSubtle,
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: -6,
  },

  hermesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.inkBg,
    borderRadius: radius.card,
    padding: 18,
    overflow: 'hidden',
  },
  hermesGlow: {
    position: 'absolute',
    right: -40,
    top: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: colors.cyan,
    opacity: 0.16,
  },
  hermesIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hermesTitle: {
    color: colors.onDark,
    fontSize: 17,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.3,
  },
  hermesSub: {
    color: '#A1A1AA',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  hermesChevron: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tenantCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 12,
    ...shadow.card,
  },
  tenantTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tenantName: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  tenantTagline: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  pricePill: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  priceText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: 9,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  tenantFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tenantCta: {
    color: colors.ink,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
  },
  tenantChevron: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
  },
  mutedText: { color: colors.textMuted, fontSize: 13 },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 12,
    ...shadow.soft,
  },
  upcomingThumb: { width: 64, height: 64, borderRadius: 18, backgroundColor: colors.surfaceAlt },
  upcomingThumbFallback: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingThumbText: { color: colors.accent, fontSize: 24, fontWeight: '900', fontStyle: 'italic' },
  upcomingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  upcomingTitle: { color: colors.text, fontSize: 15, fontWeight: '900', fontStyle: 'italic', flex: 1 },
  upcomingBadge: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cyanBorder,
    backgroundColor: colors.cyanSoft,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  upcomingBadgeText: { color: colors.cyan, fontSize: 7.5, fontWeight: '900', letterSpacing: 0.7 },
  upcomingTagline: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, marginTop: 3 },

  stepsCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 16,
    ...shadow.soft,
  },
  stepRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 11,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: colors.onDark,
    fontSize: 12,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  stepTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.2,
  },
  stepText: { color: colors.textMuted, fontSize: 11.5, lineHeight: 17, marginTop: 2 },

  footerCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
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
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    ...typography.pillButton,
    fontSize: 10,
    letterSpacing: 1.6,
  },
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.9,
  },
  favoritesLink: { alignItems: 'center', paddingVertical: 6 },
  favoritesLinkText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
}));
