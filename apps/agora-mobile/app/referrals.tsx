import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { fetchReferrals, type ReferralStats } from '@/src/profile/api';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

function short(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export default function ReferralsScreen() {
  useTheme();
  const router = useRouter();
  const auth = useAgoraAuth();
  const { t, language } = useI18n();
  const [data, setData] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setData(await fetchReferrals());
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo cargar tu programa de referidos.', 'Could not load your referral program.'));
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
        <Stack.Screen options={{ title: t('Referir amigos', 'Refer friends'), headerBackTitle: t('Atrás', 'Back') }} />
        <Text style={styles.emptyTitle}>{t('REFERIR AMIGOS', 'REFER FRIENDS')}</Text>
        <Text style={styles.mutedText}>{t('Inicia sesión para obtener tu enlace de invitación.', 'Sign in to get your invite link.')}</Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.push('/wallet')}>
          <Text style={styles.primaryBtnText}>{t('INICIAR SESIÓN', 'SIGN IN')}</Text>
        </Pressable>
      </View>
    );
  }

  async function shareLink() {
    if (!data?.referralLink) return;
    try {
      await Share.share({
        message: t(
          `Únete a Agora by Pandora's: ${data.referralLink}`,
          `Join Agora by Pandora's: ${data.referralLink}`,
        ),
      });
    } catch {
      // Compartir cancelado.
    }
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
      <Stack.Screen options={{ title: t('Referir amigos', 'Refer friends'), headerBackTitle: t('Atrás', 'Back') }} />
      <View style={styles.hero}>
        <Text style={typography.eyebrow}>{t('INVITA AL ECOSISTEMA', 'INVITE TO THE ECOSYSTEM')}</Text>
        <Text style={styles.heroTitle}>{t('REFIERE\nAMIGOS', 'REFER\nFRIENDS')}</Text>
        <Text style={styles.heroText}>
          {t(
            'Comparte tu enlace personal. Tus invitados y su estado se registran en el programa de referidos de Pandora’s.',
            'Share your personal link. Your invitees and their status are recorded in Pandora’s referral program.',
          )}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.cyan} />
          <Text style={styles.mutedText}>{t('Cargando referidos…', 'Loading referrals…')}</Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.secondaryBtn} onPress={() => void load()}>
            <Text style={styles.secondaryBtnText}>{t('REINTENTAR', 'RETRY')}</Text>
          </Pressable>
        </View>
      ) : data ? (
        <>
          <View style={styles.linkCard}>
            <Text style={styles.linkLabel}>{t('TU ENLACE', 'YOUR LINK')}</Text>
            <Text style={styles.linkText} selectable>
              {data.referralLink}
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => void shareLink()}>
              <Text style={styles.primaryBtnText}>{t('COMPARTIR ENLACE', 'SHARE LINK')}</Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <Stat label={t('Total', 'Total')} value={data.stats.totalReferrals} />
            <Stat label={t('Completados', 'Completed')} value={data.stats.completedReferrals} />
            <Stat label={t('Pendientes', 'Pending')} value={data.stats.pendingReferrals} />
          </View>

          <View style={styles.listCard}>
            <Text style={styles.sectionTitle}>{t('INVITADOS RECIENTES', 'RECENT INVITEES')}</Text>
            {data.recentReferrals.length === 0 ? (
              <Text style={styles.mutedText}>
                {t('Aún no tienes invitados registrados con tu enlace.', 'You have no invitees registered with your link yet.')}
              </Text>
            ) : (
              data.recentReferrals.map((item, index) => (
                <View
                  key={item.id}
                  style={[styles.row, index > 0 && styles.rowBorder]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowWallet}>{short(item.referredWalletAddress)}</Text>
                    <Text style={styles.rowMeta}>
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString(language === 'en' ? 'en-US' : 'es-MX') : '—'}
                      {item.referralSource ? ` · ${item.referralSource}` : ''}
                    </Text>
                  </View>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>{item.status}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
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
  linkCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    gap: 11,
    ...shadow.card,
  },
  linkLabel: {
    ...typography.sectionTitle,
    fontSize: 10,
    color: colors.textSubtle,
  },
  linkText: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Menlo',
  },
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
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  listCard: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
    ...shadow.soft,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    fontSize: 11,
    color: colors.textMuted,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowWallet: { color: colors.text, fontSize: 13, fontWeight: '800', fontFamily: 'Menlo' },
  rowMeta: { color: colors.textSubtle, fontSize: 10.5, marginTop: 2 },
  statusPill: {
    borderRadius: 9,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '900', fontStyle: 'italic' },
  mutedText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingHorizontal: 22,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { ...typography.pillButton, fontSize: 9.5 },
}));
