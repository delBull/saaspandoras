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
  VERIFICATION_LABELS,
  type CatalogItem,
} from '@/src/api/agora';
import { BottomNav } from '@/src/components/BottomNav';
import { colors, radius } from '@/src/theme';

const CHAIN_EXPLORER: Record<number, string> = {
  8453: 'https://basescan.org',
  84532: 'https://sepolia.basescan.org',
  11155111: 'https://sepolia.etherscan.io',
};

export default function OpportunitiesScreen() {
  const router = useRouter();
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
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las oportunidades.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
        <View style={styles.header}>
          <Text style={styles.title}>Oportunidades</Text>
          <Text style={styles.subtitle}>
            Ofertas y participaciones publicadas por tenants verificados. Revisa la ficha y su
            evidencia antes de decidir.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
            <Text style={styles.mutedText}>Cargando oportunidades…</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : opportunities.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Aún no hay oportunidades publicadas</Text>
            <Text style={styles.mutedText}>
              Cuando un tenant publique una oferta curada, aparecerá aquí con su información
              verificable.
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
                    <Text style={styles.priceText}>{item.pricing.formatted}</Text>
                  </View>
                </View>

                <Text style={styles.cardDesc}>{item.tagline || item.description}</Text>

                <View style={styles.chipsRow}>
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>{PRODUCT_NATURE_LABELS[item.productNature]}</Text>
                  </View>
                  {item.verificationFlags.map((flag) => (
                    <View key={flag} style={styles.chip}>
                      <Text style={styles.chipText}>{VERIFICATION_LABELS[flag]}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.evidenceRow}>
                  {contractUrl ? (
                    <Pressable onPress={() => void Linking.openURL(contractUrl)}>
                      <Text style={styles.evidenceLink}>Contrato on-chain ↗</Text>
                    </Pressable>
                  ) : null}
                  {item.evidence.whitepaperUrl ? (
                    <Pressable onPress={() => void Linking.openURL(item.evidence.whitepaperUrl!)}>
                      <Text style={styles.evidenceLink}>Whitepaper ↗</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.actionsRow}>
                  <Pressable
                    style={styles.primaryButton}
                    onPress={() => router.push(`/listing/${item.slug}`)}
                  >
                    <Text style={styles.primaryButtonText}>Ver ficha y solicitar info</Text>
                  </Pressable>
                  {item.integration.targetUrl ? (
                    <Pressable
                      style={styles.secondaryButton}
                      onPress={() => void Linking.openURL(item.integration.targetUrl!)}
                    >
                      <Text style={styles.secondaryButtonText}>{item.integration.ctaLabel}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })
        )}

        <View style={styles.howCard}>
          <Text style={styles.howTitle}>Cómo participar</Text>
          <HowStep n="1" text="Revisa la ficha, la evidencia y los términos del tenant." />
          <HowStep n="2" text="Solicita información o due diligence desde la ficha." />
          <HowStep n="3" text="El equipo del tenant te contacta y comparte el proceso de acceso." />
          <HowStep n="4" text="Participa según las reglas del proyecto y su portal verificado." />
        </View>

        <Text style={styles.disclaimer}>
          Agora muestra información curada y no garantiza rendimientos ni precios. Cada oferta es
          responsabilidad de su tenant; revisa términos y riesgos antes de participar.
        </Text>
      </ScrollView>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingBottom: 96, gap: 12 },
  header: { paddingTop: 56, paddingBottom: 4, gap: 6 },
  title: { color: colors.white, fontSize: 28, fontWeight: '900', letterSpacing: -0.7 },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  centerBox: { alignItems: 'center', gap: 8, paddingVertical: 40 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tenant: { color: colors.emerald, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  cardTitle: { color: colors.white, fontSize: 17, fontWeight: '800', marginTop: 2 },
  pricePill: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  priceText: { color: colors.emerald, fontSize: 10, fontWeight: '700' },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  evidenceRow: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  evidenceLink: { color: colors.emerald, fontSize: 11, fontWeight: '600' },
  actionsRow: { gap: 8, marginTop: 2 },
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
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontSize: 12, fontWeight: '600' },
  errorBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#7f1d1d',
    backgroundColor: colors.dangerBg,
    padding: 14,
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
  emptyTitle: { color: colors.text, fontSize: 13, fontWeight: '700' },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  howCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 12,
  },
  howTitle: { color: colors.white, fontSize: 14, fontWeight: '800' },
  howRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  howNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.emeraldDark,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howNumberText: { color: colors.emerald, fontSize: 10, fontWeight: '800' },
  howText: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  disclaimer: { color: colors.textSubtle, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 },
});
