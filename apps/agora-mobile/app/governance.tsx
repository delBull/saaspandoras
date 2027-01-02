import React, { useCallback, useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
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
import {
  fetchGovernance,
  type GovernanceProposal,
  type GovernanceSpace,
} from '@/src/api/agora';
import { AgoraWordmark } from '@/src/components/AgoraWordmark';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { SheetModal } from '@/src/components/SheetModal';
import { AGORA_API_BASE_URL, PANDORAS_DISCORD_URL } from '@/src/config';
import { useI18n } from '@/src/i18n';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

function short(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export default function GovernanceScreen() {
  useTheme();
  const { t } = useI18n();
  const [spaces, setSpaces] = useState<GovernanceSpace[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<GovernanceSpace | null>(null);
  const [selectedProposal, setSelectedProposal] = useState<GovernanceProposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchGovernance();
      setSpaces(data.spaces);
      setProposals(data.proposals);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo cargar la gobernanza.', 'Could not load governance.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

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
        <BrandHeader right={<View />} />
        <View style={styles.header}>
          <View style={styles.eyebrowRow}>
            <View style={styles.cyanDot} />
            <Text style={styles.kickerWord}>AGORA</Text>
            <Text style={typography.eyebrow}>· ON-CHAIN</Text>
          </View>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{t('GOBERNANZA', 'GOVERNANCE')}</Text>
          <Text style={styles.subtitle}>
            {t(
              'Espacios DAO de tenants publicados en Agora y sus propuestas on-chain.',
              'DAO spaces of tenants published on Agora and their on-chain proposals.',
            )}
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
            <Text style={styles.mutedText}>{t('Cargando gobernanza…', 'Loading governance…')}</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>{t('Reintentar', 'Retry')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{t('Espacios de gobernanza', 'Governance spaces')}</Text>
            {spaces.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>{t('Sin espacios DAO publicados', 'No published DAO spaces')}</Text>
                <Text style={styles.mutedText}>
                  {t(
                    'Los tenants con contrato de gobernanza aparecerán aquí.',
                    'Tenants with a governance contract will appear here.',
                  )}
                </Text>
              </View>
            ) : (
              spaces.map((space) => (
                <Pressable
                  key={space.projectSlug}
                  style={styles.spaceCard}
                  onPress={() => setSelectedSpace(space)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.spaceTitle}>{space.title}</Text>
                    <Text style={styles.spaceMeta}>
                      {space.chainName} · {short(space.governorAddress)}
                    </Text>
                  </View>
                  <View style={styles.smallButton}>
                    <Text style={styles.smallButtonText}>{t('Entrar al DAO ↗', 'Enter DAO ↗')}</Text>
                  </View>
                </Pressable>
              ))
            )}

            <Text style={styles.sectionTitle}>{t('Propuestas', 'Proposals')}</Text>
            {proposals.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>{t('Aún no hay propuestas publicadas', 'No published proposals yet')}</Text>
                <Text style={styles.mutedText}>
                  {t(
                    'Cuando un espacio DAO publique propuestas, las verás aquí con su estado y participación. No mostramos propuestas inventadas.',
                    'When a DAO space publishes proposals, you will see them here with their status and participation. We never show invented proposals.',
                  )}
                </Text>
              </View>
            ) : (
              proposals.map((p) => (
                <Pressable
                  key={`${p.proposalId}-${p.projectSlug}`}
                  style={styles.card}
                  onPress={() => setSelectedProposal(p)}
                >
                  <View style={styles.cardTop}>
                    <Text style={styles.spaceTitle}>{p.projectTitle || p.projectSlug || 'Proyecto'}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{p.statusName}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDesc}>{p.description}</Text>
                  <Text style={styles.meta}>
                    {t('A favor', 'For')}: {p.forVotes} · {t('En contra', 'Against')}: {p.againstVotes} · {t('Abstención', 'Abstain')}: {p.abstainVotes}
                  </Text>
                  {p.isExecuted ? <Text style={styles.meta}>{t('Ejecutada on-chain', 'Executed on-chain')}</Text> : null}
                </Pressable>
              ))
            )}

            <View style={styles.infoCard}>
              <AgoraWordmark size={26} />
              <Text style={styles.infoTitle}>{t('¿CÓMO PARTICIPO EN AGORA?', 'HOW DO I PARTICIPATE ON AGORA?')}</Text>
              <Text style={styles.infoText}>
                {t(
                  'Revisa la ficha del tenant y su contrato de gobernanza. Las propuestas y votos se registran on-chain en la red indicada; Agora sólo muestra información pública verificable.',
                  'Review the tenant listing and its governance contract. Proposals and votes are recorded on-chain on the indicated network; Agora only shows verifiable public information.',
                )}
              </Text>
              <Pressable style={styles.discordButton} onPress={() => void Linking.openURL(PANDORAS_DISCORD_URL)}>
                <Text style={styles.discordButtonText}>{t('DISCUSIONES EN DISCORD', 'DISCUSSIONS ON DISCORD')}</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <SheetModal
        visible={Boolean(selectedSpace)}
        onClose={() => setSelectedSpace(null)}
        eyebrow={t('ESPACIO DE GOBERNANZA', 'GOVERNANCE SPACE')}
        title={selectedSpace?.title || ''}
      >
        {selectedSpace ? (
          <>
            <Text style={styles.meta}>
              {selectedSpace.chainName} · {selectedSpace.governorAddress}
            </Text>
            <Text style={styles.cardDesc}>
              {t(
                'Revisa las propuestas on-chain y participa con tu wallet conectada desde el DAO del tenant en Agora.',
                'Review the on-chain proposals and participate with your wallet connected from the tenant DAO on Agora.',
              )}
            </Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                const slug = selectedSpace.projectSlug;
                setSelectedSpace(null);
                void WebBrowser.openBrowserAsync(`${AGORA_API_BASE_URL}/marketplace/daos/${encodeURIComponent(slug)}`);
              }}
            >
              <Text style={styles.primaryButtonText}>{t('ENTRAR AL DAO ↗', 'ENTER DAO ↗')}</Text>
            </Pressable>
            {selectedSpace.explorerUrl ? (
              <Pressable
                style={styles.secondaryButton}
                onPress={() => void Linking.openURL(selectedSpace.explorerUrl!)}
              >
                <Text style={styles.secondaryButtonText}>{t('VER CONTRATO EN EXPLORER', 'VIEW CONTRACT ON EXPLORER')}</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </SheetModal>

      <SheetModal
        visible={Boolean(selectedProposal)}
        onClose={() => setSelectedProposal(null)}
        eyebrow={t('PROPUESTA ON-CHAIN', 'ON-CHAIN PROPOSAL')}
        title={selectedProposal?.projectTitle || selectedProposal?.projectSlug || t('Propuesta', 'Proposal')}
      >
        {selectedProposal ? (
          <>
            <View style={styles.cardTop}>
              <Text style={styles.meta}>
                #{selectedProposal.proposalId} · {selectedProposal.chainId}
              </Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{selectedProposal.statusName}</Text>
              </View>
            </View>
            <Text style={styles.cardDesc}>{selectedProposal.description}</Text>
            <View style={styles.votesBox}>
              <Text style={styles.meta}>
                {t('A favor', 'For')}: {selectedProposal.forVotes}
              </Text>
              <Text style={styles.meta}>
                {t('En contra', 'Against')}: {selectedProposal.againstVotes}
              </Text>
              <Text style={styles.meta}>
                {t('Abstención', 'Abstain')}: {selectedProposal.abstainVotes}
              </Text>
              <Text style={styles.meta}>
                {t('Quórum', 'Quorum')}: {selectedProposal.quorumReached ? t('Alcanzado', 'Reached') : t('No alcanzado', 'Not reached')}
              </Text>
            </View>
            {selectedProposal.isExecuted ? (
              <Text style={styles.meta}>{t('Ejecutada on-chain', 'Executed on-chain')}</Text>
            ) : null}
            <Pressable
              style={styles.primaryButton}
              onPress={() => {
                const slug = selectedProposal.projectSlug;
                setSelectedProposal(null);
                if (slug) {
                  void WebBrowser.openBrowserAsync(
                    `${AGORA_API_BASE_URL}/marketplace/daos/${encodeURIComponent(slug)}?tab=proposals`,
                  );
                }
              }}
            >
              <Text style={styles.primaryButtonText}>{t('VER Y PARTICIPAR ↗', 'VIEW & PARTICIPATE ↗')}</Text>
            </Pressable>
          </>
        ) : null}
      </SheetModal>
      <StatusBarScrim />
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 140, gap: 13 },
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
  sectionTitle: { ...typography.sectionTitle, fontSize: 12, marginTop: 8, paddingHorizontal: 2 },
  spaceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    ...shadow.soft,
  },
  spaceTitle: { color: colors.text, fontSize: 16, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.3 },
  spaceMeta: { color: colors.textMuted, fontSize: 10.5, marginTop: 3, fontFamily: 'monospace' },
  smallButton: {
    borderRadius: 12,
    backgroundColor: colors.inkBg,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  smallButtonText: { color: colors.onDark, fontSize: 8.5, fontWeight: '900', letterSpacing: 1.1, textTransform: 'uppercase' },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    gap: 10,
    ...shadow.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statusPill: {
    borderRadius: 9,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.cyanBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusText: { color: colors.cyan, fontSize: 8, fontWeight: '900', letterSpacing: 0.9, textTransform: 'uppercase' },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  meta: { color: colors.textSubtle, fontSize: 10.5 },
  errorBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    padding: 16,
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
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 20,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '900', fontStyle: 'italic' },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  infoCard: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 20,
    gap: 8,
    marginTop: 8,
    ...shadow.soft,
  },
  infoTitle: { ...typography.sectionTitle, fontSize: 12 },
  infoText: { color: colors.textMuted, fontSize: 12.5, lineHeight: 19 },
  discordButton: {
    marginTop: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 12,
    alignItems: 'center',
  },
  discordButtonText: {
    color: colors.text,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  primaryButton: {
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: { ...typography.pillButton, fontSize: 10 },
  votesBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    padding: 12,
    gap: 4,
  },
}));
