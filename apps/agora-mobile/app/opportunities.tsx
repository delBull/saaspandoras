import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  fetchCatalog,
  PRODUCT_NATURE_LABELS,
  PRODUCT_NATURE_LABELS_EN,
  VERIFICATION_LABELS,
  VERIFICATION_LABELS_EN,
  type CatalogItem,
} from '@/src/api/agora';
import { BottomNav } from '@/src/components/BottomNav';
import { AgoraWordmark } from '@/src/components/AgoraWordmark';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { useI18n } from '@/src/i18n';
import { useCurrency } from '@/src/currency/useCurrency';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

const CHAIN_EXPLORER: Record<number, string> = {
  8453: 'https://basescan.org',
  84532: 'https://sepolia.basescan.org',
  11155111: 'https://sepolia.etherscan.io',
};

export default function OpportunitiesScreen() {
  useTheme();
  const router = useRouter();
  const { t, isEnglish } = useI18n();
  const { formatPrice } = useCurrency();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setItems(await fetchCatalog());
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudieron cargar las oportunidades.', 'Could not load opportunities.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const opportunities = useMemo(
    () =>
      items.filter(
        (item) =>
          item.vertical === 'RWA_REAL_ESTATE' ||
          item.productNature === 'FRACTIONAL_RIGHT' ||
          item.productNature === 'MEMBERSHIP_PASS' ||
          item.productNature === 'PRODUCT_OFFER' ||
          item.productNature === 'ACCESS_LICENSE' ||
          item.productNature === 'B2B_SERVICE' ||
          item.productNature === 'UTILITY_TOKEN',
      ),
    [items],
  );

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
          <View style={styles.eyebrowRow}>
            <View style={styles.cyanDot} />
            <Text style={styles.kickerWord}>AGORA</Text>
            <Text style={typography.eyebrow}>{t('· OFERTAS CURADAS', '· CURATED OFFERS')}</Text>
          </View>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{t('OPORTUNIDADES', 'OPPORTUNITIES')}</Text>
          <Text style={styles.subtitle}>
            {t(
              'Ofertas y participaciones publicadas por tenants verificados. Revisa la ficha y su evidencia antes de decidir.',
              'Offers and participations published by verified tenants. Review each listing and its evidence before deciding.',
            )}
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
            <Text style={styles.mutedText}>{t('Cargando oportunidades…', 'Loading opportunities…')}</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : opportunities.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>{t('Aún no hay oportunidades publicadas', 'No published opportunities yet')}</Text>
            <Text style={styles.mutedText}>
              {t(
                'Cuando un tenant publique una oferta curada, aparecerá aquí con su información verificable.',
                'When a tenant publishes a curated offer, it will appear here with verifiable information.',
              )}
            </Text>
          </View>
        ) : (
          opportunities.map((item) => {
            const chainBase = item.evidence.chainId ? CHAIN_EXPLORER[item.evidence.chainId] : undefined;
            const contractUrl =
              chainBase && item.evidence.contractAddress
                ? `${chainBase}/address/${item.evidence.contractAddress}`
                : null;
            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tenant}>{item.tenantName}</Text>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                  </View>
                  <View style={styles.pricePill}>
                    <Text style={styles.priceText}>{formatPrice(item.pricing)}</Text>
                  </View>
                </View>

                <Text style={styles.cardDesc}>{item.tagline || item.description}</Text>

                <View style={styles.chipsRow}>
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>
                      {isEnglish ? PRODUCT_NATURE_LABELS_EN[item.productNature] : PRODUCT_NATURE_LABELS[item.productNature]}
                    </Text>
                  </View>
                  {item.verificationFlags.map((flag) => (
                    <View key={flag} style={styles.chip}>
                      <Text style={styles.chipText}>
                        {isEnglish ? VERIFICATION_LABELS_EN[flag] : VERIFICATION_LABELS[flag]}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.evidenceRow}>
                  {contractUrl ? (
                    <Pressable onPress={() => void Linking.openURL(contractUrl)}>
                      <Text style={styles.evidenceLink}>{t('Contrato on-chain ↗', 'On-chain contract ↗')}</Text>
                    </Pressable>
                  ) : null}
                  {item.evidence.whitepaperUrl ? (
                    <Pressable onPress={() => void Linking.openURL(item.evidence.whitepaperUrl!)}>
                      <Text style={styles.evidenceLink}>{t('Whitepaper ↗', 'Whitepaper ↗')}</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.actionsRow}>
                  <Pressable
                    style={styles.primaryButton}
                    onPress={() => router.push(`/listing/${item.slug}`)}
                  >
                    <Text style={styles.primaryButtonText}>{t('Ver ficha y solicitar info', 'View listing and request info')}</Text>
                  </Pressable>
                  {item.integration.targetUrl ? (
                    <Pressable
                      style={styles.secondaryButton}
                      onPress={() => void Linking.openURL(item.integration.targetUrl!)}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {isEnglish && item.integration.ctaLabel === 'Visitar Portal'
                          ? 'Visit portal'
                          : item.integration.ctaLabel}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })
        )}

        <View style={styles.howCard}>
          <AgoraWordmark size={26} />
          <Text style={styles.howTitle}>{t('CÓMO PARTICIPAR EN AGORA', 'HOW TO PARTICIPATE ON AGORA')}</Text>
          <HowStep n="1" text={t('Revisa la ficha, la evidencia y los términos del tenant.', 'Review the listing, evidence and tenant terms.')} />
          <HowStep n="2" text={t('Solicita información o due diligence desde la ficha.', 'Request information or due diligence from the listing.')} />
          <HowStep n="3" text={t('El equipo del tenant te contacta y comparte el proceso de acceso.', 'The tenant team contacts you and shares the access process.')} />
          <HowStep n="4" text={t('Participa según las reglas del proyecto y su portal verificado.', 'Participate under the project rules and its verified portal.')} />
        </View>

        <Text style={styles.disclaimer}>
          {t(
            'Agora muestra información curada y no garantiza rendimientos ni precios. Cada oferta es responsabilidad de su tenant; revisa términos y riesgos antes de participar.',
            'Agora shows curated information and does not guarantee returns or prices. Each offer is the responsibility of its tenant; review terms and risks before participating.',
          )}
        </Text>
      </ScrollView>
      <StatusBarScrim />
      <BottomNav variant="light" />
    </View>
  );
}

function HowStep({ n, text }: { n: string; text: string }) {
  return (
    <View style={styles.howRow}>
      <View style={styles.howNumber}>
        <Text style={styles.howNumberText}>{n}</Text>
      </View>
      <Text style={styles.howText}>{text}</Text>
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140, gap: 14 },
  header: { paddingTop: 4, paddingBottom: 4, gap: 8 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cyanDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.cyan },
  kickerWord: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.1,
  },
  title: { ...typography.display, fontSize: 34, lineHeight: 35, letterSpacing: -1.4 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19, maxWidth: 340 },
  centerBox: { alignItems: 'center', gap: 8, paddingVertical: 40 },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    gap: 12,
    ...shadow.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tenant: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: 1.3,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
    marginTop: 3,
  },
  pricePill: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  priceText: { color: colors.text, fontSize: 11, fontWeight: '900', fontStyle: 'italic' },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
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
  evidenceRow: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  evidenceLink: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  actionsRow: { gap: 8, marginTop: 2 },
  primaryButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryButtonText: { ...typography.pillButton, fontSize: 9.5 },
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
  errorBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    padding: 16,
    gap: 8,
  },
  errorText: { color: colors.danger, fontSize: 12 },
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 22,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '900', fontStyle: 'italic' },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  howCard: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 14,
    ...shadow.soft,
  },
  howTitle: { ...typography.sectionTitle, fontSize: 12 },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  howNumber: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howNumberText: { color: colors.onDark, fontSize: 11, fontWeight: '900', fontStyle: 'italic' },
  howText: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  disclaimer: { color: colors.textSubtle, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 },
}));
