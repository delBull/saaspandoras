import React, { useCallback, useEffect, useState } from 'react';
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
import { Stack, useRouter } from 'expo-router';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { fetchPboxSummary, type PboxClaimRow, type PboxSummary } from '@/src/wallet/pboxApi';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

const STATUS_STYLE: Record<string, { bg: string; text: string; labelEs: string; labelEn: string }> = {
  PENDING: { bg: '#FEF3C7', text: '#92400E', labelEs: 'En cola', labelEn: 'Queued' },
  SUBMITTING: { bg: '#DBEAFE', text: '#1D4ED8', labelEs: 'Confirmando', labelEn: 'Confirming' },
  CONFIRMED: { bg: '#DCFCE7', text: '#166534', labelEs: 'Confirmado', labelEn: 'Confirmed' },
  FAILED: { bg: '#FEE2E2', text: '#991B1B', labelEs: 'Falló', labelEn: 'Failed' },
};

function fmtDate(value: string | null, locale: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function TransactionsScreen() {
  useTheme();
  const router = useRouter();
  const auth = useAgoraAuth();
  const { t, language } = useI18n();
  const [summary, setSummary] = useState<PboxSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setSummary(await fetchPboxSummary());
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo cargar tu historial.', 'Could not load your history.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (auth.status === 'authenticated') void load();
    else setLoading(false);
  }, [auth.status, load]);

  if (auth.status !== 'authenticated') {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('Historial', 'History'), headerBackTitle: t('Atrás', 'Back') }} />
        <Text style={styles.emptyTitle}>{t('HISTORIAL', 'HISTORY')}</Text>
        <Text style={styles.mutedText}>{t('Inicia sesión para ver tus transacciones.', 'Sign in to view your transactions.')}</Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.push('/wallet')}>
          <Text style={styles.primaryBtnText}>{t('INICIAR SESIÓN', 'SIGN IN')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={colors.cyan}
        />
      }
    >
      <Stack.Screen options={{ title: t('Historial', 'History'), headerBackTitle: t('Atrás', 'Back') }} />
      <View style={styles.hero}>
        <Text style={typography.eyebrow}>{t('MOVIMIENTOS VERIFICADOS', 'VERIFIED MOVEMENTS')}</Text>
        <Text style={styles.heroTitle}>{t('HISTORIAL DE\nTRANSACCIONES', 'TRANSACTION\nHISTORY')}</Text>
        <Text style={styles.heroText}>
          {t(
            'Reclamos PBOX registrados por tu cuenta. Cada transacción enlaza a su hash on-chain cuando fue confirmada en Base.',
            'PBOX claims recorded by your account. Each transaction links to its on-chain hash when confirmed on Base.',
          )}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.cyan} />
          <Text style={styles.mutedText}>{t('Cargando historial…', 'Loading history…')}</Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.secondaryBtn} onPress={() => void load()}>
            <Text style={styles.secondaryBtnText}>{t('REINTENTAR', 'RETRY')}</Text>
          </Pressable>
        </View>
      ) : summary ? (
        <>
          <View style={styles.statsRow}>
            <Stat label={t('Ganado', 'Earned')} value={summary.balance.totalEarned} />
            <Stat label={t('En proceso', 'Pending')} value={summary.balance.reserved} />
            <Stat label={t('Reclamado', 'Claimed')} value={summary.balance.claimed} />
          </View>
          {summary.claims.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>{t('SIN TRANSACCIONES AÚN', 'NO TRANSACTIONS YET')}</Text>
              <Text style={styles.mutedText}>
                {t(
                  'Cuando reclames PBOX, tus movimientos aparecerán aquí con su estado y hash.',
                  'When you claim PBOX, your movements will appear here with status and hash.',
                )}
              </Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {summary.claims.map((claim: PboxClaimRow, index: number) => {
                const s = STATUS_STYLE[claim.status] ?? {
                  bg: colors.surfaceAlt,
                  text: colors.textMuted,
                  labelEs: claim.status,
                  labelEn: claim.status,
                };
                const txUrl = claim.txHash ? `https://basescan.org/tx/${claim.txHash}` : null;
                return (
                  <Pressable
                    key={claim.id}
                    style={[styles.row, index > 0 && styles.rowBorder]}
                    onPress={() => {
                      if (txUrl) void Linking.openURL(txUrl);
                    }}
                    disabled={!txUrl}
                  >
                    <View style={styles.rowIcon}>
                      <Text style={styles.rowIconText}>P</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowAmount}>{claim.amount} PBOX</Text>
                      <Text style={styles.rowMeta}>{fmtDate(claim.createdAt, language === 'en' ? 'en-US' : 'es-MX')}</Text>
                      {claim.txHash ? (
                        <Text style={styles.rowHash} numberOfLines={1}>
                          tx {claim.txHash.slice(0, 10)}…{claim.txHash.slice(-6)}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: s.bg }]}>
                      <Text style={[styles.statusText, { color: s.text }]}>{t(s.labelEs, s.labelEn)}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCell}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 15 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  hero: { gap: 8, paddingTop: 6 },
  heroTitle: {
    ...typography.display,
    fontSize: 32,
    lineHeight: 33,
    letterSpacing: -1.3,
  },
  heroText: { color: colors.textMuted, fontSize: 12.5, lineHeight: 19 },
  centerBox: { alignItems: 'center', gap: 8, paddingVertical: 40 },
  errorBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    padding: 16,
    gap: 10,
  },
  errorText: { color: colors.danger, fontSize: 12 },
  secondaryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.inkBg,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtnText: { ...typography.pillButton, fontSize: 8.5 },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    ...shadow.soft,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.6,
  },
  statLabel: {
    color: colors.textSubtle,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  emptyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 24,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  mutedText: { color: colors.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  listCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    ...shadow.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconText: { color: colors.accent, fontSize: 15, fontWeight: '900', fontStyle: 'italic' },
  rowAmount: { color: colors.text, fontSize: 14, fontWeight: '900', fontStyle: 'italic' },
  rowMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  rowHash: { color: colors.textSubtle, fontSize: 9.5, fontFamily: 'Menlo', marginTop: 2 },
  statusPill: { borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5 },
  statusText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  primaryBtn: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingHorizontal: 26,
    paddingVertical: 14,
  },
  primaryBtnText: { ...typography.pillButton, fontSize: 9.5 },
}));
