import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { BottomNav } from '@/src/components/BottomNav';
import {
  authenticateBiometric,
  getBiometricEnabled,
  isBiometricSupported,
  markBiometricPrompted,
  setBiometricEnabled,
  wasBiometricPrompted,
} from '@/src/security/biometrics';
import {
  fetchPboxSummary,
  PboxApiError,
  requestPboxClaim,
  type PboxClaimRow,
  type PboxSummary,
} from '@/src/wallet/pboxApi';

const W = {
  bg: '#F5F6F2',
  card: '#FFFFFF',
  cardAlt: '#EEF0EA',
  text: '#09090B',
  muted: '#6B7280',
  subtle: '#9CA3AF',
  border: '#E4E7E0',
  black: '#09090B',
  green: '#22C55E',
  greenDark: '#052E16',
  lime: '#C8F169',
  violet: '#4F46E5',
  violetSoft: '#EEF0FF',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
  white: '#FFFFFF',
} as const;

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  PENDING: { bg: '#FEF3C7', text: '#92400E', label: 'En cola' },
  SUBMITTING: { bg: '#DBEAFE', text: '#1D4ED8', label: 'Confirmando' },
  CONFIRMED: { bg: '#DCFCE7', text: '#166534', label: 'Confirmado' },
  FAILED: { bg: '#FEE2E2', text: '#991B1B', label: 'Falló' },
};

function short(addr: string | null | undefined, size = 5): string {
  if (!addr) return '—';
  if (addr.length <= size * 2 + 2) return addr;
  return `${addr.slice(0, size + 2)}…${addr.slice(-size)}`;
}

function fmtDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
}

type EmailStep = 'choose' | 'email' | 'code';

export function WalletScreen() {
  const router = useRouter();
  const auth = useAgoraAuth();
  const { status, address, error: authError } = auth;

  const [step, setStep] = useState<EmailStep>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [summary, setSummary] = useState<PboxSummary | null>(null);
  const [loadingPbox, setLoadingPbox] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pboxError, setPboxError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);

  const loadPbox = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoadingPbox(true);
    setPboxError(null);
    try {
      const data = await fetchPboxSummary();
      setSummary(data);
      setSessionExpired(false);
    } catch (err) {
      if (err instanceof PboxApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setPboxError(err instanceof Error ? err.message : 'No se pudo cargar tu PBOX.');
      }
    } finally {
      setLoadingPbox(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') {
      void loadPbox();
    } else {
      setSummary(null);
      setPboxError(null);
      setSessionExpired(false);
    }
  }, [status, loadPbox]);

  // Al primer registro/login, ofrecer Face ID/biometría una sola vez.
  const biometricPromptedRef = useRef(false);
  useEffect(() => {
    if (status !== 'authenticated' || biometricPromptedRef.current) return;
    biometricPromptedRef.current = true;
    void (async () => {
      const [supported, prompted, enabled] = await Promise.all([
        isBiometricSupported(),
        wasBiometricPrompted(),
        getBiometricEnabled(),
      ]);
      if (!supported || prompted || enabled) return;
      await markBiometricPrompted();
      Alert.alert(
        'Protege tu wallet con Face ID',
        'Activa biometría para desbloquear Agora Wallet y confirmar acciones sensibles como reclamar PBOX. Puedes cambiarlo en Configuración.',
        [
          { text: 'Ahora no', style: 'cancel' },
          {
            text: 'Activar Face ID',
            onPress: () => {
              void (async () => {
                const ok = await authenticateBiometric('Activa Face ID para Agora Wallet');
                if (ok) await setBiometricEnabled(true);
              })();
            },
          },
        ],
      );
    })();
  }, [status]);

  const hasActiveClaim = Boolean(
    summary?.claims?.some((c) => c.status === 'PENDING' || c.status === 'SUBMITTING'),
  );
  useEffect(() => {
    if (status !== 'authenticated' || !hasActiveClaim) return;
    const timer = setInterval(() => void loadPbox(true), 15_000);
    return () => clearInterval(timer);
  }, [status, hasActiveClaim, loadPbox]);

  async function handleSendCode() {
    setLocalError(null);
    if (!email.trim()) {
      setLocalError('Escribe tu correo.');
      return;
    }
    setSendingCode(true);
    try {
      await auth.sendEmailCode(email);
      setStep('code');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo enviar el código.');
    } finally {
      setSendingCode(false);
    }
  }

  async function handleVerifyCode() {
    setLocalError(null);
    if (!code.trim()) {
      setLocalError('Escribe el código que te enviamos.');
      return;
    }
    try {
      await auth.verifyEmailCode(email, code);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No se pudo verificar el código.');
    }
  }

  async function handleClaim() {
    if (claiming) return;
    setClaimMessage(null);
    setPboxError(null);
    try {
      const [supported, enabled] = await Promise.all([
        isBiometricSupported(),
        getBiometricEnabled(),
      ]);
      if (supported && enabled) {
        const ok = await authenticateBiometric('Confirma con Face ID para reclamar PBOX');
        if (!ok) {
          setPboxError('Confirma con Face ID para reclamar PBOX.');
          return;
        }
      }
      setClaiming(true);
      const result = await requestPboxClaim();
      setClaimMessage(result.message || 'Reclamo en cola; se confirma en background.');
      await loadPbox(true);
    } catch (err) {
      if (err instanceof PboxApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setPboxError(err instanceof Error ? err.message : 'No se pudo solicitar el reclamo.');
      }
    } finally {
      setClaiming(false);
    }
  }

  async function shareAddress() {
    if (!address) return;
    try {
      await Share.share({ message: address });
    } catch {
      // Share cancelado o no disponible.
    }
  }

  const busy = status === 'connecting' || status === 'signing';
  const displayError = localError || authError;

  const totalAvailable = summary?.balance.available ?? 0;

  const header = useMemo(
    () => (
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>A</Text>
          </View>
          <Text style={styles.brandTitle}>Agora Wallet</Text>
        </View>
        {status === 'authenticated' ? (
          <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
            <Text style={styles.signOut}>Ajustes</Text>
          </Pressable>
        ) : null}
      </View>
    ),
    [status, router],
  );

  if (status !== 'authenticated') {
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.onboarding} keyboardShouldPersistTaps="handled">
          {header}
          <View style={styles.onboardingHero}>
            <Text style={styles.onboardingTitle}>
              Tu PBOX,{'\n'}sin fricción.
            </Text>
            <Text style={styles.onboardingSubtitle}>
              Entra con tu correo, Apple o Google. Sin frases semilla. Tu wallet se crea con tu
              cuenta y tú controlas el acceso.
            </Text>
          </View>

          {!auth.clientConfigured ? (
            <View style={styles.noticeWarn}>
              <Text style={styles.noticeWarnText}>
                Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID en la app para habilitar el inicio
                de sesión.
              </Text>
            </View>
          ) : null}

          {step === 'choose' ? (
            <View style={styles.authActions}>
              <Pressable
                disabled={busy || !auth.clientConfigured}
                style={[styles.primaryBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                onPress={() => {
                  setLocalError(null);
                  auth.clearError();
                  setStep('email');
                }}
              >
                <Text style={styles.primaryBtnText}>
                  {busy ? 'Conectando…' : 'Continuar con email'}
                </Text>
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>o</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.socialRow}>
                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.socialBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => void auth.signInSocial('apple')}
                >
                  <Text style={styles.socialBtnGlyph}></Text>
                  <Text style={styles.socialBtnText}>Continuar con Apple</Text>
                </Pressable>
                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.socialBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => void auth.signInSocial('google')}
                >
                  <Text style={styles.socialBtnGlyph}>G</Text>
                  <Text style={styles.socialBtnText}>Continuar con Google</Text>
                </Pressable>
              </View>
            </View>
          ) : step === 'email' ? (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Entra con tu correo</Text>
              <Text style={styles.formSubtitle}>Te enviamos un código de un solo uso.</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="tu@correo.com"
                placeholderTextColor={W.subtle}
                style={styles.input}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                editable={!sendingCode && !busy}
              />
              <Pressable
                disabled={sendingCode || busy}
                style={[styles.primaryBtn, (sendingCode || busy) && styles.disabled]}
                onPress={() => void handleSendCode()}
              >
                <Text style={styles.primaryBtnText}>
                  {sendingCode ? 'Enviando…' : 'Enviar código'}
                </Text>
              </Pressable>
              <Pressable onPress={() => setStep('choose')} disabled={sendingCode || busy}>
                <Text style={styles.linkText}>Volver</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Revisa tu correo</Text>
              <Text style={styles.formSubtitle}>
                Enviamos un código a {email.trim().toLowerCase()}.
              </Text>
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder="Código de 6 dígitos"
                placeholderTextColor={W.subtle}
                style={styles.input}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                editable={!busy}
              />
              <Pressable
                disabled={busy}
                style={[styles.primaryBtn, busy && styles.disabled]}
                onPress={() => void handleVerifyCode()}
              >
                <Text style={styles.primaryBtnText}>{busy ? 'Verificando…' : 'Entrar'}</Text>
              </Pressable>
              <Pressable onPress={() => setStep('email')} disabled={busy}>
                <Text style={styles.linkText}>Cambiar correo</Text>
              </Pressable>
            </View>
          )}

          {displayError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          ) : null}

          <Text style={styles.legal}>
            Al continuar aceptas el Aviso de Privacidad de Agora. PBOX es un token de utilidad: no
            es inversión, no promete rendimiento y no se redime por dinero fiat.
          </Text>
          <View style={styles.legalLinksRow}>
            <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/privacy')}>
              <Text style={styles.legalLink}>Aviso de Privacidad</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/support')}>
              <Text style={styles.legalLink}>Soporte</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => router.replace('/')} style={styles.guestLink}>
            <Text style={styles.linkText}>Explorar Agora sin cuenta</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadPbox(true)}
          tintColor={W.green}
        />
      }
    >
      {header}

      {sessionExpired ? (
        <View style={styles.noticeWarn}>
          <Text style={styles.noticeWarnText}>
            Tu sesión venció. Renueva para ver tu PBOX.
          </Text>
          <Pressable
            style={styles.smallPrimaryBtn}
            onPress={() => {
              void auth.retryLogin();
            }}
          >
            <Text style={styles.smallPrimaryBtnText}>Renovar sesión</Text>
          </Pressable>
        </View>
      ) : null}

      {loadingPbox && !summary ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={W.green} />
          <Text style={styles.mutedText}>Cargando tu PBOX…</Text>
        </View>
      ) : summary ? (
        <>
          <View style={styles.balanceHero}>
            <Text style={styles.balanceLabel}>PBOX DISPONIBLE</Text>
            <Text style={styles.balanceAmount}>{totalAvailable}</Text>
            <Text style={styles.balanceSub}>
              Token de utilidad · sin valor monetario garantizado
            </Text>
            <Pressable onPress={() => void shareAddress()} hitSlop={8}>
              <Text style={styles.addressText}>{short(address, 6)}</Text>
            </Pressable>
          </View>

          <View style={styles.actionsRow}>
            <ActionCircle
              label="Reclamar"
              glyph="P"
              primary
              onPress={() => void handleClaim()}
              disabled={claiming || !summary.configured || totalAvailable <= 0 || hasActiveClaim}
              loading={claiming}
            />
            <ActionCircle
              label="Refrescar"
              glyph="↻"
              onPress={() => void loadPbox(true)}
            />
            <ActionCircle label="Dirección" glyph="0x" onPress={() => void shareAddress()} />
            <ActionCircle label="Market" glyph="A" onPress={() => router.push('/')} />
          </View>

          {!summary.configured ? (
            <View style={styles.noticeWarn}>
              <Text style={styles.noticeWarnText}>
                El minteo PBOX no está configurado en este entorno. Puedes ver tu saldo, pero el
                reclamo no estará disponible.
              </Text>
            </View>
          ) : hasActiveClaim ? (
            <View style={styles.bannerViolet}>
              <Text style={styles.bannerTitle}>Reclamo en proceso</Text>
              <Text style={styles.bannerBody}>
                Estamos confirmando tu transacción en la red. Se actualiza automáticamente.
              </Text>
            </View>
          ) : totalAvailable > 0 ? (
            <View style={styles.bannerGreen}>
              <Text style={styles.bannerTitleDark}>
                Tienes {totalAvailable} PBOX listos para reclamar
              </Text>
              <Text style={styles.bannerBodyDark}>
                Se reservan y se envían a tu wallet en segundo plano; se confirman on-chain.
              </Text>
              <Pressable
                disabled={claiming || !summary.configured}
                style={[styles.bannerBtn, (claiming || !summary.configured) && styles.disabled]}
                onPress={() => void handleClaim()}
              >
                <Text style={styles.bannerBtnText}>
                  {claiming ? 'Procesando…' : 'Reclamar PBOX'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.bannerNeutral}>
              <Text style={styles.bannerTitle}>Sin PBOX disponible por ahora</Text>
              <Text style={styles.bannerBody}>
                Participa en el ecosistema para acumular recompensas verificadas.
              </Text>
            </View>
          )}

          {claimMessage ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{claimMessage}</Text>
            </View>
          ) : null}
          {pboxError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{pboxError}</Text>
            </View>
          ) : null}

          <View style={styles.statsRow}>
            <StatCell label="Ganado" value={summary.balance.totalEarned} />
            <StatCell label="En proceso" value={summary.balance.reserved} />
            <StatCell label="Reclamado" value={summary.balance.claimed} />
          </View>

          <View style={styles.activityHeader}>
            <Text style={styles.activityTitle}>Actividad</Text>
          </View>
          {summary.claims.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.mutedText}>Aún no tienes reclamos registrados.</Text>
            </View>
          ) : (
            <View style={styles.activityCard}>
              {summary.claims.map((claim: PboxClaimRow, index: number) => {
                const s = STATUS_STYLE[claim.status] ?? {
                  bg: W.cardAlt,
                  text: W.muted,
                  label: claim.status,
                };
                return (
                  <View
                    key={claim.id}
                    style={[styles.activityRow, index > 0 && styles.activityRowBorder]}
                  >
                    <View style={styles.activityIcon}>
                      <Text style={styles.activityIconText}>P</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityAmount}>{claim.amount} PBOX</Text>
                      <Text style={styles.activityMeta}>
                        {fmtDate(claim.createdAt)}
                        {claim.txHash ? ` · tx ${short(claim.txHash, 4)}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: s.bg }]}>
                      <Text style={[styles.statusPillText, { color: s.text }]}>{s.label}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </>
      ) : (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{pboxError || 'No se pudo cargar tu PBOX.'}</Text>
          <Pressable style={styles.smallPrimaryBtn} onPress={() => void loadPbox()}>
            <Text style={styles.smallPrimaryBtnText}>Reintentar</Text>
          </Pressable>
        </View>
      )}
      </ScrollView>
      <BottomNav variant="light" />
    </View>
  );
}

function ActionCircle({
  label,
  glyph,
  onPress,
  primary,
  disabled,
  loading,
}: {
  label: string;
  glyph: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable style={styles.actionItem} onPress={onPress} disabled={disabled}>
      <View
        style={[
          styles.actionCircle,
          primary && styles.actionCirclePrimary,
          disabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={W.white} />
        ) : (
          <Text style={[styles.actionGlyph, primary && styles.actionGlyphPrimary]}>{glyph}</Text>
        )}
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function StatCell({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCell}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: W.bg },
  content: { padding: 20, paddingBottom: 100, gap: 16 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 4,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: W.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: W.white, fontWeight: '900', fontSize: 14 },
  brandTitle: { color: W.text, fontWeight: '800', fontSize: 16, letterSpacing: -0.3 },
  signOut: { color: W.muted, fontSize: 12, fontWeight: '600' },

  onboarding: { padding: 24, paddingTop: 56, paddingBottom: 48, gap: 22 },
  onboardingHero: { marginTop: 56, gap: 12 },
  onboardingTitle: {
    color: W.text,
    fontSize: 40,
    lineHeight: 42,
    fontWeight: '900',
    letterSpacing: -1.4,
  },
  onboardingSubtitle: { color: W.muted, fontSize: 15, lineHeight: 22, maxWidth: 340 },
  authActions: { gap: 14, marginTop: 12 },
  primaryBtn: {
    backgroundColor: W.green,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryBtnText: { color: W.black, fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: W.border },
  dividerText: { color: W.subtle, fontSize: 12 },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: W.black,
    borderRadius: 999,
    paddingVertical: 15,
  },
  socialBtnGlyph: { color: W.white, fontSize: 15, fontWeight: '900' },
  socialBtnText: { color: W.white, fontSize: 12, fontWeight: '700' },
  legalLinksRow: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
  legalLink: { color: W.muted, fontSize: 11, fontWeight: '600', textDecorationLine: 'underline' },
  formCard: {
    backgroundColor: W.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: W.border,
    padding: 18,
    gap: 12,
  },
  formTitle: { color: W.text, fontSize: 18, fontWeight: '800' },
  formSubtitle: { color: W.muted, fontSize: 13, lineHeight: 18 },
  input: {
    backgroundColor: W.cardAlt,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: W.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: W.text,
  },
  linkText: { color: W.muted, fontSize: 13, textAlign: 'center', paddingVertical: 4 },
  guestLink: { alignItems: 'center', paddingVertical: 4 },
  legal: { color: W.subtle, fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 8 },

  loadingBox: { alignItems: 'center', gap: 8, paddingVertical: 48 },
  balanceHero: { alignItems: 'center', gap: 6, paddingVertical: 18 },
  balanceLabel: {
    color: W.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  balanceAmount: {
    color: W.text,
    fontSize: 64,
    lineHeight: 68,
    fontWeight: '900',
    letterSpacing: -2,
  },
  balanceSub: { color: W.subtle, fontSize: 11, textAlign: 'center' },
  addressText: { color: W.muted, fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginTop: 2 },

  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginTop: 4,
  },
  actionItem: { alignItems: 'center', gap: 6, width: 74 },
  actionCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: W.border,
    backgroundColor: W.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCirclePrimary: { backgroundColor: W.black, borderColor: W.black },
  actionGlyph: { color: W.text, fontSize: 18, fontWeight: '800' },
  actionGlyphPrimary: { color: W.lime },
  actionLabel: { color: W.text, fontSize: 11, fontWeight: '600' },

  noticeWarn: {
    backgroundColor: W.amberSoft,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  noticeWarnText: { color: W.amber, fontSize: 12, lineHeight: 17 },
  smallPrimaryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: W.black,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  smallPrimaryBtnText: { color: W.white, fontSize: 12, fontWeight: '700' },

  bannerViolet: {
    backgroundColor: W.violet,
    borderRadius: 22,
    padding: 18,
    gap: 6,
  },
  bannerTitle: { color: W.white, fontSize: 15, fontWeight: '800' },
  bannerBody: { color: 'rgba(255,255,255,0.85)', fontSize: 12, lineHeight: 17 },
  bannerGreen: {
    backgroundColor: W.lime,
    borderRadius: 22,
    padding: 18,
    gap: 6,
  },
  bannerTitleDark: { color: W.greenDark, fontSize: 15, fontWeight: '800' },
  bannerBodyDark: { color: '#14532D', fontSize: 12, lineHeight: 17 },
  bannerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: W.greenDark,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 4,
  },
  bannerBtnText: { color: W.white, fontSize: 12, fontWeight: '800' },
  bannerNeutral: {
    backgroundColor: W.cardAlt,
    borderRadius: 22,
    padding: 16,
    gap: 5,
  },
  successBox: {
    backgroundColor: '#DCFCE7',
    borderRadius: 16,
    padding: 12,
  },
  successText: { color: '#166534', fontSize: 12, fontWeight: '600' },
  errorBox: {
    backgroundColor: W.redSoft,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  errorText: { color: W.red, fontSize: 12, fontWeight: '600' },

  statsRow: {
    flexDirection: 'row',
    backgroundColor: W.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: W.border,
    paddingVertical: 14,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { color: W.text, fontSize: 18, fontWeight: '800' },
  statLabel: { color: W.muted, fontSize: 11 },

  activityHeader: { marginTop: 6 },
  activityTitle: { color: W.text, fontSize: 16, fontWeight: '800' },
  emptyCard: {
    backgroundColor: W.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: W.border,
    padding: 18,
  },
  activityCard: {
    backgroundColor: W.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: W.border,
    paddingHorizontal: 14,
  },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  activityRowBorder: { borderTopWidth: 1, borderTopColor: W.border },
  activityIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: W.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityIconText: { color: W.text, fontWeight: '900', fontSize: 13 },
  activityAmount: { color: W.text, fontSize: 13, fontWeight: '700' },
  activityMeta: { color: W.subtle, fontSize: 11, marginTop: 1 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  statusPillText: { fontSize: 10, fontWeight: '700' },
  mutedText: { color: W.muted, fontSize: 13 },
});
