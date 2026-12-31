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
import {
  fetchGovernance,
  type GovernanceProposal,
  type GovernanceSpace,
} from '@/src/api/agora';
import { BottomNav } from '@/src/components/BottomNav';
import { colors, radius } from '@/src/theme';

function short(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export default function GovernanceScreen() {
  const [spaces, setSpaces] = useState<GovernanceSpace[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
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
      setError(err instanceof Error ? err.message : 'No se pudo cargar la gobernanza.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
        <View style={styles.header}>
          <Text style={styles.title}>Gobernanza</Text>
          <Text style={styles.subtitle}>
            Espacios DAO de tenants publicados en Agora y sus propuestas on-chain.
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.emerald} />
            <Text style={styles.mutedText}>Cargando gobernanza…</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void load()}>
              <Text style={styles.secondaryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Espacios de gobernanza</Text>
            {spaces.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>Sin espacios DAO publicados</Text>
                <Text style={styles.mutedText}>
                  Los tenants con contrato de gobernanza aparecerán aquí.
                </Text>
              </View>
            ) : (
              spaces.map((space) => (
                <View key={space.projectSlug} style={styles.spaceCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.spaceTitle}>{space.title}</Text>
                    <Text style={styles.spaceMeta}>
                      {space.chainName} · {short(space.governorAddress)}
                    </Text>
                  </View>
                  {space.explorerUrl ? (
                    <Pressable
                      style={styles.smallButton}
                      onPress={() => void Linking.openURL(space.explorerUrl!)}
                    >
                      <Text style={styles.smallButtonText}>Ver contrato ↗</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}

            <Text style={styles.sectionTitle}>Propuestas</Text>
            {proposals.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>Aún no hay propuestas publicadas</Text>
                <Text style={styles.mutedText}>
                  Cuando un espacio DAO publique propuestas, las verás aquí con su estado y
                  participación. No mostramos propuestas inventadas.
                </Text>
              </View>
            ) : (
              proposals.map((p) => (
                <View key={`${p.proposalId}-${p.projectSlug}`} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.spaceTitle}>{p.projectTitle || p.projectSlug || 'Proyecto'}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{p.statusName}</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDesc}>{p.description}</Text>
                  <Text style={styles.meta}>
                    A favor: {p.forVotes} · En contra: {p.againstVotes} · Abstención: {p.abstainVotes}
                  </Text>
                  {p.isExecuted ? <Text style={styles.meta}>Ejecutada on-chain</Text> : null}
                </View>
              ))
            )}

            <View style={styles.infoCard}>
              <Text style={styles.infoTitle}>¿Cómo participo?</Text>
              <Text style={styles.infoText}>
                Revisa la ficha del tenant y su contrato de gobernanza. Las propuestas y votos se
                registran on-chain en la red indicada; Agora sólo muestra información pública
                verificable.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
      <BottomNav variant="light" />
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
  sectionTitle: { color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 8 },
  spaceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
  },
  spaceTitle: { color: colors.white, fontSize: 14, fontWeight: '800' },
  spaceMeta: { color: colors.textMuted, fontSize: 11, marginTop: 3, fontFamily: 'monospace' },
  smallButton: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.emeraldDark,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallButtonText: { color: colors.emerald, fontSize: 10, fontWeight: '700' },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statusPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: { color: colors.text, fontSize: 10, fontWeight: '700' },
  cardDesc: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  meta: { color: colors.textSubtle, fontSize: 10 },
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
  emptyBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    padding: 20,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: { color: colors.text, fontSize: 13, fontWeight: '700' },
  mutedText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  infoCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 6,
    marginTop: 6,
  },
  infoTitle: { color: colors.white, fontSize: 13, fontWeight: '800' },
  infoText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
