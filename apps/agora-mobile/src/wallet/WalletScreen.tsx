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
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { BrandHeader } from '@/src/components/BrandHeader';
import { StatusBarScrim } from '@/src/components/StatusBarScrim';
import { useI18n } from '@/src/i18n';
import { colors, createThemedStyles, useTheme } from '@/src/theme';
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
  type PboxSummary,
} from '@/src/wallet/pboxApi';


type EmailStep = 'choose' | 'email' | 'code';

function translateAuthError(message: string): string {
  const map: Record<string, string> = {
    'Inicio de sesión cancelado.': 'Sign-in cancelled.',
    'Falta configurar thirdweb en la app.': 'thirdweb is not configured in the app.',
    'No se pudo completar el inicio de sesión.': 'Could not complete sign-in.',
    'No se pudo iniciar la sesión (nonce).': 'Could not start the session (nonce).',
    'No se pudo firmar el inicio de sesión.': 'Could not sign the login message.',
    'No se pudo verificar la sesión.': 'Could not verify the session.',
    'Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID.': 'EXPO_PUBLIC_THIRDWEB_CLIENT_ID is missing.',
    'Escribe tu correo.': 'Enter your email.',
    'Escribe el código que te enviamos.': 'Enter the code we sent you.',
  };
  return map[message] || message;
}

export function WalletScreen() {
  useTheme();
  const router = useRouter();
  const auth = useAgoraAuth();
  const { t, isEnglish } = useI18n();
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
        t('Protege tu wallet con Face ID', 'Protect your wallet with Face ID'),
        t(
          'Activa biometría para desbloquear Agora Wallet y confirmar acciones sensibles como reclamar PBOX. Puedes cambiarlo en Perfil.',
          'Enable biometrics to unlock Agora Wallet and confirm sensitive actions like claiming PBOX. You can change it in Profile.',
        ),
        [
          { text: t('Ahora no', 'Not now'), style: 'cancel' },
          {
            text: t('Activar Face ID', 'Enable Face ID'),
            onPress: () => {
              void (async () => {
                const ok = await authenticateBiometric(t('Activa Face ID para Agora Wallet', 'Enable Face ID for Agora Wallet'));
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
      setLocalError(t('Escribe tu correo.', 'Enter your email.'));
      return;
    }
    setSendingCode(true);
    try {
      await auth.sendEmailCode(email);
      setStep('code');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t('No se pudo enviar el código.', 'Could not send the code.'));
    } finally {
      setSendingCode(false);
    }
  }

  async function handleVerifyCode() {
    setLocalError(null);
    if (!code.trim()) {
      setLocalError(t('Escribe el código que te enviamos.', 'Enter the code we sent you.'));
      return;
    }
    try {
      await auth.verifyEmailCode(email, code);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t('No se pudo verificar el código.', 'Could not verify the code.'));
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
        const ok = await authenticateBiometric(t('Confirma con Face ID para reclamar PBOX', 'Confirm with Face ID to claim PBOX'));
        if (!ok) {
          setPboxError(t('Confirma con Face ID para reclamar PBOX.', 'Confirm with Face ID to claim PBOX.'));
          return;
        }
      }
      setClaiming(true);
      const result = await requestPboxClaim();
      setClaimMessage(result.message || t('Reclamo en cola; se confirma en segundo plano.', 'Claim queued; it will be confirmed in the background.'));
      await loadPbox(true);
    } catch (err) {
      if (err instanceof PboxApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        setPboxError(err instanceof Error ? err.message : t('No se pudo solicitar el reclamo.', 'Could not request the claim.'));
      }
    } finally {
      setClaiming(false);
    }
  }

  const busy = status === 'connecting' || status === 'signing';
  const localizedAuthError = isEnglish && authError ? translateAuthError(authError) : authError;
  const displayError = localError || localizedAuthError;

  const totalAvailable = summary?.balance.available ?? 0;

  const header = useMemo(() => <BrandHeader />, []);

  if (status !== 'authenticated') {
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StatusBarScrim />
        <ScrollView contentContainerStyle={styles.onboarding} keyboardShouldPersistTaps="handled">
          {header}
          <View style={styles.onboardingHero}>
            <View style={styles.eyebrowRow}>
              <View style={styles.cyanDot} />
              <Text style={styles.eyebrow}>{t('WALLET · ACCESO SIN FRICCIÓN', 'WALLET · FRICTIONLESS ACCESS')}</Text>
            </View>
            <Text style={styles.onboardingTitle}>
              {t('TU PBOX,\nSIN FRICCIÓN.', 'YOUR PBOX,\nWITHOUT FRICTION.')}
            </Text>
            <Text style={styles.onboardingSubtitle}>
              {t(
                'Entra con tu correo, Apple o Google. Sin frases semilla. Tu wallet se crea con tu cuenta y tú controlas el acceso.',
                'Sign in with email, Apple or Google. No seed phrases. Your wallet is created with your account and you control access.',
              )}
            </Text>
          </View>

          {!auth.clientConfigured ? (
            <View style={styles.noticeWarn}>
              <Text style={styles.noticeWarnText}>
                {t(
                  'Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID en la app para habilitar el inicio de sesión.',
                  'EXPO_PUBLIC_THIRDWEB_CLIENT_ID is missing in the app, so sign-in is disabled.',
                )}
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
                  {busy ? t('CONECTANDO…', 'CONNECTING…') : t('CONTINUAR CON EMAIL', 'CONTINUE WITH EMAIL')}
                </Text>
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('o', 'or')}</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.socialRow}>
                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.socialBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => void auth.signInSocial('apple')}
                >
                  <SymbolView
                    name="apple.logo"
                    size={16}
                    tintColor={colors.text}
                    fallback={<Text style={styles.socialBtnGlyph}></Text>}
                  />
                  <Text style={styles.socialBtnText}>{t('Continuar con Apple', 'Continue with Apple')}</Text>
                </Pressable>
                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.socialBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => void auth.signInSocial('google')}
                >
                  <Text style={styles.socialBtnGlyph}>G</Text>
                  <Text style={styles.socialBtnText}>{t('Continuar con Google', 'Continue with Google')}</Text>
                </Pressable>
              </View>

              <Text style={styles.externalLabel}>{t('O con tu wallet externa', 'Or with your external wallet')}</Text>
              <View style={styles.externalRow}>
                {([
                  ['metamask', 'MetaMask'],
                  ['walletconnect', 'WalletConnect'],
                  ['coinbase', 'Coinbase'],
                ] as const).map(([provider, label]) => (
                  <Pressable
                    key={provider}
                    disabled={busy || !auth.clientConfigured}
                    style={[styles.externalBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                    onPress={() => {
                      setLocalError(null);
                      auth.clearError();
                      void auth.signInExternal(provider);
                    }}
                  >
                    <Text style={styles.externalBtnText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : step === 'email' ? (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>{t('Entra con tu correo', 'Sign in with your email')}</Text>
              <Text style={styles.formSubtitle}>{t('Te enviamos un código de un solo uso.', 'We send you a one-time code.')}</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder={t('tu@correo.com', 'you@email.com')}
                placeholderTextColor={colors.textSubtle}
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
                  {sendingCode ? t('ENVIANDO…', 'SENDING…') : t('ENVIAR CÓDIGO', 'SEND CODE')}
                </Text>
              </Pressable>
              <Pressable onPress={() => setStep('choose')} disabled={sendingCode || busy}>
                <Text style={styles.linkText}>{t('Volver', 'Back')}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>{t('Revisa tu correo', 'Check your email')}</Text>
              <Text style={styles.formSubtitle}>
                {t('Enviamos un código a', 'We sent a code to')} {email.trim().toLowerCase()}.
              </Text>
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder={t('Código de 6 dígitos', '6-digit code')}
                placeholderTextColor={colors.textSubtle}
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
                <Text style={styles.primaryBtnText}>{busy ? t('VERIFICANDO…', 'VERIFYING…') : t('ENTRAR', 'SIGN IN')}</Text>
              </Pressable>
              <Pressable onPress={() => setStep('email')} disabled={busy}>
                <Text style={styles.linkText}>{t('Cambiar correo', 'Change email')}</Text>
              </Pressable>
            </View>
          )}

          {displayError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          ) : null}

          <Text style={styles.legal}>
            {t(
              'Al continuar aceptas el Aviso de Privacidad de Agora. PBOX es un token de utilidad: no es inversión, no promete rendimiento y no se redime por dinero fiat.',
              'By continuing you accept Agora’s Privacy Notice. PBOX is a utility token: it is not an investment, does not promise returns and cannot be redeemed for fiat money.',
            )}
          </Text>
          <View style={styles.legalLinksRow}>
            <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/privacy')}>
              <Text style={styles.legalLink}>{t('Aviso de Privacidad', 'Privacy Notice')}</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/support')}>
              <Text style={styles.legalLink}>{t('Soporte', 'Support')}</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => router.replace('/')} style={styles.guestLink}>
            <Text style={styles.linkText}>{t('Explorar Agora sin cuenta', 'Explore Agora without an account')}</Text>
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
          tintColor={colors.emerald}
        />
      }
    >
      {header}

      {sessionExpired ? (
        <View style={styles.noticeWarn}>
          <Text style={styles.noticeWarnText}>
            {t('Tu sesión venció. Renueva para ver tu PBOX.', 'Your session expired. Renew it to see your PBOX.')}
          </Text>
          <Pressable
            style={styles.smallPrimaryBtn}
            onPress={() => {
              void auth.retryLogin();
            }}
          >
            <Text style={styles.smallPrimaryBtnText}>{t('Renovar sesión', 'Renew session')}</Text>
          </Pressable>
        </View>
      ) : null}

      {loadingPbox && !summary ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.emerald} />
          <Text style={styles.mutedText}>{t('Cargando tu PBOX…', 'Loading your PBOX…')}</Text>
        </View>
      ) : summary ? (
        <>
          <View style={styles.balanceHero}>
            <View style={styles.balanceGlow} />
            <View style={styles.balanceTopRow}>
              <View style={styles.balanceLabelRow}>
                <View style={styles.balanceIcon}>
                  <SymbolView
                    name="wallet.pass.fill"
                    size={12}
                    tintColor={colors.onDark}
                    fallback={<Text style={{ color: colors.onDark, fontSize: 10 }}>P</Text>}
                  />
                </View>
                <Text style={styles.balanceLabel}>{t('BÓVEDA PBOX', 'PBOX VAULT')}</Text>
              </View>
            </View>
            <View style={styles.balanceAmountRow}>
              <Text style={styles.balanceAmount}>{totalAvailable}</Text>
              <Text style={styles.balanceUnit}>PBOX</Text>
            </View>
            <Text style={styles.balanceSub}>
              {t('Token de utilidad · sin valor monetario garantizado', 'Utility token · no guaranteed monetary value')}
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <ActionCircle
              label={t('Reclamar', 'Claim')}
              icon="sparkles"
              primary
              onPress={() => void handleClaim()}
              disabled={claiming || !summary.configured || totalAvailable <= 0 || hasActiveClaim}
              loading={claiming}
            />
            <ActionCircle
              label={t('Refrescar', 'Refresh')}
              icon="arrow.clockwise"
              onPress={() => void loadPbox(true)}
            />
            <ActionCircle
              label={t('Historial', 'History')}
              icon="clock.arrow.circlepath"
              onPress={() => router.push('/transactions')}
            />
            <ActionCircle label={t('Market', 'Market')} icon="bag.fill" onPress={() => router.push('/')} />
          </View>

          {!summary.configured ? (
            <View style={styles.noticeWarn}>
              <Text style={styles.noticeWarnText}>
                {t(
                  'El minteo PBOX no está configurado en este entorno. Puedes ver tu saldo, pero el reclamo no estará disponible.',
                  'PBOX minting is not configured in this environment. You can see your balance, but claiming is unavailable.',
                )}
              </Text>
            </View>
          ) : hasActiveClaim ? (
            <View style={styles.bannerViolet}>
              <Text style={styles.bannerTitle}>{t('Reclamo en proceso', 'Claim in progress')}</Text>
              <Text style={styles.bannerBody}>
                {t(
                  'Estamos confirmando tu transacción en la red. Se actualiza automáticamente.',
                  'We are confirming your transaction on-chain. It updates automatically.',
                )}
              </Text>
            </View>
          ) : totalAvailable > 0 ? (
            <View style={styles.bannerGreen}>
              <Text style={styles.bannerTitleDark}>
                {t(
                  `Tienes ${totalAvailable} PBOX listos para reclamar`,
                  `You have ${totalAvailable} PBOX ready to claim`,
                )}
              </Text>
              <Text style={styles.bannerBodyDark}>
                {t(
                  'Se reservan y se envían a tu wallet en segundo plano; se confirman on-chain.',
                  'They are reserved and sent to your wallet in the background; confirmation happens on-chain.',
                )}
              </Text>
              <Pressable
                disabled={claiming || !summary.configured}
                style={[styles.bannerBtn, (claiming || !summary.configured) && styles.disabled]}
                onPress={() => void handleClaim()}
              >
                <Text style={styles.bannerBtnText}>
                  {claiming ? t('Procesando…', 'Processing…') : t('Reclamar PBOX', 'Claim PBOX')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.bannerNeutral}>
              <Text style={styles.bannerTitle}>{t('Sin PBOX disponible por ahora', 'No PBOX available right now')}</Text>
              <Text style={styles.bannerBody}>
                {t(
                  'Participa en el ecosistema para acumular recompensas verificadas.',
                  'Take part in the ecosystem to accumulate verified rewards.',
                )}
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
            <StatCell label={t('Ganado', 'Earned')} value={summary.balance.totalEarned} />
            <StatCell label={t('En proceso', 'Pending')} value={summary.balance.reserved} />
            <StatCell label={t('Reclamado', 'Claimed')} value={summary.balance.claimed} />
          </View>

        </>
      ) : (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{pboxError || t('No se pudo cargar tu PBOX.', 'Could not load your PBOX.')}</Text>
          <Pressable style={styles.smallPrimaryBtn} onPress={() => void loadPbox()}>
            <Text style={styles.smallPrimaryBtnText}>{t('Reintentar', 'Retry')}</Text>
          </Pressable>
        </View>
      )}
      </ScrollView>
      <StatusBarScrim />
    </View>
  );
}

function ActionCircle({
  label,
  icon,
  onPress,
  primary,
  disabled,
  loading,
}: {
  label: string;
  icon: string;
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
          <ActivityIndicator size="small" color={colors.onDark} />
        ) : (
          <SymbolView
            name={icon as any}
            size={21}
            tintColor={primary ? colors.accent : colors.text}
            fallback={<Text style={styles.actionGlyph}>◆</Text>}
          />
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

const styles = createThemedStyles((W) => ({
  screen: { flex: 1, backgroundColor: W.bg },
  content: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 140, gap: 16 },
  settingsPill: {
    backgroundColor: W.inkBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsPillText: { color: colors.onDark, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  signOut: { color: W.muted, fontSize: 12, fontWeight: '600' },

  onboarding: { paddingHorizontal: 24, paddingTop: 0, paddingBottom: 140, gap: 22 },
  onboardingHero: { marginTop: 28, gap: 11 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cyanDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#06B6D4' },
  eyebrow: {
    color: W.subtle,
    fontSize: 10,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
  },
  onboardingTitle: {
    color: W.text,
    fontSize: 40,
    lineHeight: 41,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.6,
  },
  onboardingSubtitle: { color: W.muted, fontSize: 14.5, lineHeight: 21, maxWidth: 340 },
  authActions: { gap: 14, marginTop: 12 },
  primaryBtn: {
    backgroundColor: W.inkBg,
    borderRadius: 24,
    paddingVertical: 17,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: colors.onDark,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  disabled: { opacity: 0.45 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: W.border },
  dividerText: { color: W.subtle, fontSize: 11, fontWeight: '800' },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: W.card,
    borderWidth: 1,
    borderColor: '#E4E4E7',
    borderRadius: 24,
    paddingVertical: 15,
  },
  socialBtnGlyph: { color: W.text, fontSize: 15, fontWeight: '900' },
  externalLabel: {
    color: W.subtle,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginTop: 2,
  },
  externalRow: { flexDirection: 'row', gap: 8 },
  externalBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: W.border,
    backgroundColor: W.card,
    paddingVertical: 11,
    alignItems: 'center',
  },
  externalBtnText: { color: W.text, fontSize: 10.5, fontWeight: '800' },
  socialBtnText: { color: W.text, fontSize: 11, fontWeight: '800' },
  legalLinksRow: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
  legalLink: { color: W.muted, fontSize: 11, fontWeight: '600', textDecorationLine: 'underline' },
  formCard: {
    backgroundColor: W.card,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: W.border,
    padding: 22,
    gap: 13,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 3,
  },
  formTitle: { color: W.text, fontSize: 21, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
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
  balanceHero: {
    backgroundColor: W.card,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: W.border,
    padding: 24,
    gap: 8,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 3,
  },
  balanceGlow: {
    position: 'absolute',
    right: -50,
    top: -55,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#06B6D4',
    opacity: 0.07,
  },
  balanceTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balanceLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  balanceIcon: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: W.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: {
    color: W.muted,
    fontSize: 9.5,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
  },
  addressPill: {
    backgroundColor: W.cardAlt,
    borderWidth: 1,
    borderColor: W.border,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  addressText: {
    color: W.muted,
    fontSize: 9,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  balanceAmountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  balanceAmount: {
    color: W.text,
    fontSize: 54,
    lineHeight: 58,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2.2,
  },
  balanceUnit: {
    color: '#06B6D4',
    fontSize: 12,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  balanceSub: { color: W.subtle, fontSize: 11, lineHeight: 16 },

  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 2,
  },
  actionItem: { alignItems: 'center', gap: 7, width: 76 },
  actionCircle: {
    width: 58,
    height: 58,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: W.border,
    backgroundColor: W.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  actionCirclePrimary: { backgroundColor: W.inkBg, borderColor: W.inkBg },
  actionGlyph: { color: W.text, fontSize: 18, fontWeight: '800' },
  actionLabel: {
    color: W.muted,
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  noticeWarn: {
    backgroundColor: W.amberSoft,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  noticeWarnText: { color: W.amber, fontSize: 12, lineHeight: 17 },
  smallPrimaryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: W.inkBg,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  smallPrimaryBtnText: { color: colors.onDark, fontSize: 12, fontWeight: '700' },

  bannerViolet: {
    backgroundColor: W.violet,
    borderRadius: 28,
    padding: 20,
    gap: 6,
  },
  bannerTitle: { color: colors.onDark, fontSize: 16, fontWeight: '900', fontStyle: 'italic' },
  bannerBody: { color: 'rgba(255,255,255,0.75)', fontSize: 12, lineHeight: 17 },
  bannerGreen: {
    backgroundColor: W.lime,
    borderRadius: 28,
    padding: 20,
    gap: 6,
  },
  bannerTitleDark: { color: W.greenDark, fontSize: 16, fontWeight: '900', fontStyle: 'italic' },
  bannerBodyDark: { color: '#14532D', fontSize: 12, lineHeight: 17 },
  bannerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: W.greenDark,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginTop: 4,
  },
  bannerBtnText: { color: colors.onDark, fontSize: 9, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase' },
  bannerNeutral: {
    backgroundColor: W.cardAlt,
    borderWidth: 1,
    borderColor: W.border,
    borderRadius: 28,
    padding: 18,
    gap: 5,
  },
  successBox: {
    backgroundColor: W.emeraldDark,
    borderRadius: 16,
    padding: 12,
  },
  successText: { color: W.emerald, fontSize: 12, fontWeight: '600' },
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
    borderRadius: 26,
    borderWidth: 1,
    borderColor: W.border,
    paddingVertical: 16,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { color: W.text, fontSize: 21, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.6 },
  statLabel: {
    color: W.subtle,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },

  activityHeader: { marginTop: 6, paddingHorizontal: 2 },
  activityTitle: {
    color: W.text,
    fontSize: 12,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  emptyCard: {
    backgroundColor: W.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: W.border,
    padding: 18,
  },
  activityCard: {
    backgroundColor: W.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: W.border,
    paddingHorizontal: 16,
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
}));
