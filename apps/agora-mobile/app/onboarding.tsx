import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { markOnboardingSeen } from '@/src/onboarding/storage';
import { useI18n } from '@/src/i18n';

type Step = 'choose' | 'email' | 'code';

const INK = '#090B10';
const SURFACE = '#11141B';
const LINE = 'rgba(255,255,255,0.10)';
const MINT = '#20F2D5';
const TEXT = '#F4F6F8';
const MUTED = 'rgba(244,246,248,0.62)';

function translateAuthError(message: string): string {
  const map: Record<string, string> = {
    'Inicio de sesión cancelado.': 'Sign-in cancelled.',
    'Falta configurar thirdweb en la app.': 'thirdweb is not configured in the app.',
    'No se pudo completar el inicio de sesión.': 'Could not complete sign-in.',
    'No se pudo iniciar la sesión (nonce).': 'Could not start the session (nonce).',
    'No se pudo firmar el inicio de sesión.': 'Could not sign the login message.',
    'No se pudo verificar la sesión.': 'Could not verify the session.',
  };
  return map[message] || message;
}

const FEATURES = [
  {
    icon: 'sparkles',
    es: ['CURADURÍA', 'HUMANA'],
    en: ['HUMAN', 'CURATION'],
    bodyEs: 'Apps, activos reales y servicios revisados antes de publicarse.',
    bodyEn: 'Apps, real-world assets and services reviewed before publishing.',
  },
  {
    icon: 'wallet.pass.fill',
    es: ['WALLET', 'SIN SEMILLA'],
    en: ['SEEDLESS', 'WALLET'],
    bodyEs: 'Entra con Apple, Google o correo. Tu wallet se crea contigo.',
    bodyEn: 'Sign in with Apple, Google or email. Your wallet is created with you.',
  },
  {
    icon: 'building.columns.fill',
    es: ['VOZ', 'REAL'],
    en: ['REAL', 'VOICE'],
    bodyEs: 'Artefactos y gobernanza on-chain en los tenants que participas.',
    bodyEn: 'On-chain artifacts and governance in the tenants you join.',
  },
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const auth = useAgoraAuth();
  const { t, isEnglish } = useI18n();

  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showExternal, setShowExternal] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 480, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 520, useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);

  useEffect(() => {
    if (auth.status === 'authenticated') {
      void markOnboardingSeen().finally(() => router.replace('/'));
    }
  }, [auth.status, router]);

  const busy = auth.status === 'connecting' || auth.status === 'signing';
  const localizedAuthError = isEnglish && auth.error ? translateAuthError(auth.error) : auth.error;
  const displayError = localError || localizedAuthError;

  const finishGuest = async () => {
    await markOnboardingSeen();
    router.replace('/');
  };

  const handleSendCode = async () => {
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
  };

  const handleVerifyCode = async () => {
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
  };

  const yearBadge = useMemo(() => '2027', []);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />
      <View pointerEvents="none" style={styles.glowC} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, 18) + 10, paddingBottom: Math.max(insets.bottom, 18) + 18 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }] }}>
          <View style={styles.brandRow}>
            <Image
              source={require('../assets/brand/agora-wordmark-dark.png')}
              style={styles.wordmark}
              resizeMode="contain"
            />
            <View style={styles.yearPill}>
              <Text style={styles.yearText}>{yearBadge}</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <View style={styles.eyebrowRow}>
              <View style={styles.dot} />
              <Text style={styles.eyebrow}>
                {t('MARKETPLACE CURADO · BY PANDORA\'S', 'CURATED MARKETPLACE · BY PANDORA\'S')}
              </Text>
            </View>
            <Text style={styles.h1}>
              {t('DESCUBRE.\n', 'DISCOVER.\n')}
              <Text style={styles.h1Accent}>{t('PARTICIPA.\n', 'JOIN IN.\n')}</Text>
              {t('GOBIERNA.', 'GOVERN.')}
            </Text>
            <Text style={styles.sub}>
              {t(
                'Activos reales, apps y servicios curados. Entra en segundos, sin frase semilla: tu cuenta crea tu wallet.',
                'Curated real-world assets, apps and services. Get in within seconds, no seed phrase: your account creates your wallet.',
              )}
            </Text>
          </View>

          {!auth.clientConfigured ? (
            <View style={styles.warn}>
              <Text style={styles.warnText}>
                {t(
                  'Falta configurar EXPO_PUBLIC_THIRDWEB_CLIENT_ID en la app para habilitar el inicio de sesión.',
                  'EXPO_PUBLIC_THIRDWEB_CLIENT_ID is missing in the app, so sign-in is disabled.',
                )}
              </Text>
            </View>
          ) : null}

          <View style={styles.authPanel}>
            {step === 'choose' ? (
              <>
                <Text style={styles.panelEyebrow}>
                  {t('EMPIEZA SIN FRICCIÓN', 'START WITHOUT FRICTION')}
                </Text>
                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.appleBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => {
                    setLocalError(null);
                    auth.clearError();
                    void auth.signInSocial('apple');
                  }}
                >
                  {busy ? (
                    <ActivityIndicator color={INK} />
                  ) : (
                    <>
                      <SymbolView
                        name="apple.logo"
                        size={17}
                        tintColor={INK}
                        fallback={<Text style={[styles.btnGlyphDark]}></Text>}
                      />
                      <Text style={styles.appleText}>{t('Continuar con Apple', 'Continue with Apple')}</Text>
                    </>
                  )}
                </Pressable>

                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.outlineBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => {
                    setLocalError(null);
                    auth.clearError();
                    void auth.signInSocial('google');
                  }}
                >
                  <Text style={styles.googleGlyph}>G</Text>
                  <Text style={styles.outlineText}>{t('Continuar con Google', 'Continue with Google')}</Text>
                </Pressable>

                <Pressable
                  disabled={busy || !auth.clientConfigured}
                  style={[styles.mintBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                  onPress={() => {
                    setLocalError(null);
                    auth.clearError();
                    setStep('email');
                  }}
                >
                  <Text style={styles.mintText}>{t('Continuar con correo', 'Continue with email')}</Text>
                </Pressable>

                <View style={styles.biometricRow}>
                  <SymbolView
                    name="faceid"
                    size={16}
                    tintColor={MINT}
                    fallback={<Text style={{ color: MINT }}>◎</Text>}
                  />
                  <Text style={styles.biometricText}>
                    {t(
                      'Face ID / biometría opcional para desbloquear y confirmar acciones sensibles.',
                      'Optional Face ID / biometrics to unlock and confirm sensitive actions.',
                    )}
                  </Text>
                </View>

                <Pressable
                  style={styles.externalToggle}
                  onPress={() => setShowExternal((v) => !v)}
                  hitSlop={6}
                >
                  <Text style={styles.externalToggleText}>
                    {showExternal
                      ? t('Ocultar wallets externas', 'Hide external wallets')
                      : t('Ya tengo wallet · MetaMask / WalletConnect', 'I already have a wallet · MetaMask / WalletConnect')}
                  </Text>
                  <Text style={styles.externalChevron}>{showExternal ? '−' : '+'}</Text>
                </Pressable>
                {showExternal ? (
                  <View style={styles.externalGrid}>
                    <Pressable
                      disabled={busy || !auth.clientConfigured}
                      style={[styles.externalBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                      onPress={() => {
                        setLocalError(null);
                        auth.clearError();
                        void auth.signInExternal('metamask');
                      }}
                    >
                      <Text style={styles.externalBtnLabel}>MetaMask</Text>
                    </Pressable>
                    <Pressable
                      disabled={busy || !auth.clientConfigured}
                      style={[styles.externalBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                      onPress={() => {
                        setLocalError(null);
                        auth.clearError();
                        void auth.signInExternal('walletconnect');
                      }}
                    >
                      <Text style={styles.externalBtnLabel}>WalletConnect</Text>
                    </Pressable>
                    <Pressable
                      disabled={busy || !auth.clientConfigured}
                      style={[styles.externalBtn, (busy || !auth.clientConfigured) && styles.disabled]}
                      onPress={() => {
                        setLocalError(null);
                        auth.clearError();
                        void auth.signInExternal('coinbase');
                      }}
                    >
                      <Text style={styles.externalBtnLabel}>Coinbase Wallet</Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            ) : step === 'email' ? (
              <>
                <Text style={styles.panelEyebrow}>{t('ENTRA CON TU CORREO', 'SIGN IN WITH EMAIL')}</Text>
                <Text style={styles.formHint}>
                  {t('Te enviamos un código de un solo uso.', 'We send you a one-time code.')}
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t('tu@correo.com', 'you@email.com')}
                  placeholderTextColor="rgba(244,246,248,0.35)"
                  style={styles.input}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  editable={!sendingCode && !busy}
                />
                <Pressable
                  disabled={sendingCode || busy}
                  style={[styles.mintBtn, (sendingCode || busy) && styles.disabled]}
                  onPress={() => void handleSendCode()}
                >
                  <Text style={styles.mintText}>
                    {sendingCode ? t('ENVIANDO…', 'SENDING…') : t('ENVIAR CÓDIGO', 'SEND CODE')}
                  </Text>
                </Pressable>
                <Pressable onPress={() => setStep('choose')} disabled={sendingCode || busy}>
                  <Text style={styles.link}>{t('← Volver', '← Back')}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.panelEyebrow}>{t('REVISA TU CORREO', 'CHECK YOUR EMAIL')}</Text>
                <Text style={styles.formHint}>
                  {t('Enviamos un código a', 'We sent a code to')} {email.trim().toLowerCase()}.
                </Text>
                <TextInput
                  value={code}
                  onChangeText={setCode}
                  placeholder={t('Código de 6 dígitos', '6-digit code')}
                  placeholderTextColor="rgba(244,246,248,0.35)"
                  style={styles.input}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  editable={!busy}
                />
                <Pressable
                  disabled={busy}
                  style={[styles.mintBtn, busy && styles.disabled]}
                  onPress={() => void handleVerifyCode()}
                >
                  {busy ? (
                    <ActivityIndicator color={INK} />
                  ) : (
                    <Text style={styles.mintText}>{t('ENTRAR', 'SIGN IN')}</Text>
                  )}
                </Pressable>
                <Pressable onPress={() => setStep('email')} disabled={busy}>
                  <Text style={styles.link}>{t('Cambiar correo', 'Change email')}</Text>
                </Pressable>
              </>
            )}

            {displayError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{displayError}</Text>
              </View>
            ) : null}

            <Pressable onPress={() => void finishGuest()} style={styles.guestBtn} hitSlop={6}>
              <Text style={styles.guestText}>
                {t('Explorar Agora sin cuenta  →', 'Explore Agora without an account  →')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.whyRow}>
            <Text style={styles.whyTitle}>{t('POR QUÉ AGORA', 'WHY AGORA')}</Text>
            <Text style={styles.whySub}>{t('Curaduría real, no un directorio.', 'Real curation, not a directory.')}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featureRow}
            decelerationRate="fast"
            snapToInterval={196}
          >
            {FEATURES.map((feature) => (
              <View key={feature.icon} style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <SymbolView
                    name={feature.icon as any}
                    size={18}
                    tintColor={MINT}
                    fallback={<Text style={{ color: MINT, fontWeight: '900' }}>✦</Text>}
                  />
                </View>
                <Text style={styles.featureTitle}>
                  {(isEnglish ? feature.en : feature.es).join('\n')}
                </Text>
                <Text style={styles.featureBody}>
                  {isEnglish ? feature.bodyEn : feature.bodyEs}
                </Text>
              </View>
            ))}
          </ScrollView>


          <View style={styles.legalRow}>
            <Text style={styles.legalText}>
              {t(
                'Al continuar aceptas el Aviso de Privacidad de Agora. PBOX es un token de utilidad: no es inversión, no promete rendimiento y no se redime por dinero fiat.',
                'By continuing you accept Agora’s Privacy Notice. PBOX is a utility token: it is not an investment, does not promise returns and cannot be redeemed for fiat money.',
              )}
            </Text>
            <View style={styles.legalLinks}>
              <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/privacy')}>
                <Text style={styles.legalLink}>{t('Privacidad', 'Privacy')}</Text>
              </Pressable>
              <Pressable onPress={() => void Linking.openURL('https://app.pandoras.finance/support')}>
                <Text style={styles.legalLink}>{t('Soporte', 'Support')}</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: INK },
  glowA: {
    position: 'absolute',
    top: -120,
    right: -110,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: MINT,
    opacity: 0.18,
  },
  glowB: {
    position: 'absolute',
    top: 120,
    left: -160,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: '#5B5BFF',
    opacity: 0.16,
  },
  glowC: {
    position: 'absolute',
    bottom: -160,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: MINT,
    opacity: 0.10,
  },
  content: { paddingHorizontal: 22, gap: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { width: 128, height: 40 },
  yearPill: {
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  yearText: { color: MINT, fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  hero: { marginTop: 14, gap: 12 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: MINT },
  eyebrow: { color: 'rgba(244,246,248,0.55)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  h1: {
    color: TEXT,
    fontSize: 46,
    lineHeight: 44,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2,
    textTransform: 'uppercase',
  },
  h1Accent: { color: MINT },
  sub: { color: MUTED, fontSize: 14, lineHeight: 21, maxWidth: 350 },
  featureRow: { gap: 10, paddingRight: 10, paddingVertical: 2 },
  featureCard: {
    width: 186,
    minHeight: 142,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: 'rgba(255,255,255,0.045)',
    padding: 15,
    gap: 9,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: 'rgba(32,242,213,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    color: TEXT,
    fontSize: 13,
    lineHeight: 14,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  featureBody: { color: MUTED, fontSize: 11, lineHeight: 16 },
  warn: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.35)',
    backgroundColor: 'rgba(252,211,77,0.10)',
    padding: 12,
  },
  warnText: { color: '#FCD34D', fontSize: 11, lineHeight: 16 },
  authPanel: {
    borderRadius: 30,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: SURFACE,
    padding: 18,
    gap: 11,
  },
  panelEyebrow: {
    color: 'rgba(244,246,248,0.55)',
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  appleBtn: {
    height: 52,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  appleText: { color: INK, fontSize: 13, fontWeight: '800' },
  btnGlyphDark: { color: INK, fontSize: 15, fontWeight: '900' },
  outlineBtn: {
    height: 52,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: 'rgba(255,255,255,0.04)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  googleGlyph: { color: TEXT, fontSize: 15, fontWeight: '900' },
  outlineText: { color: TEXT, fontSize: 13, fontWeight: '800' },
  mintBtn: {
    height: 52,
    borderRadius: 18,
    backgroundColor: MINT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mintText: {
    color: INK,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  biometricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
    paddingHorizontal: 2,
  },
  biometricText: { flex: 1, color: MUTED, fontSize: 10.5, lineHeight: 15 },
  formHint: { color: MUTED, fontSize: 12, lineHeight: 17 },
  input: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 14,
    color: TEXT,
    fontSize: 14,
  },
  link: { color: MUTED, fontSize: 11.5, fontWeight: '700', paddingVertical: 4 },
  errorBox: {
    borderRadius: 14,
    backgroundColor: 'rgba(185,28,28,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(252,165,165,0.35)',
    padding: 10,
  },
  errorText: { color: '#FCA5A5', fontSize: 11.5, lineHeight: 16 },
  guestBtn: { alignItems: 'center', paddingTop: 4, paddingBottom: 2 },
  guestText: { color: 'rgba(244,246,248,0.70)', fontSize: 11.5, fontWeight: '700' },
  legalRow: { gap: 8 },
  legalText: { color: 'rgba(244,246,248,0.42)', fontSize: 10, lineHeight: 15 },
  legalLinks: { flexDirection: 'row', gap: 16 },
  legalLink: {
    color: 'rgba(244,246,248,0.62)',
    fontSize: 10.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  whyRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  whyTitle: {
    color: 'rgba(244,246,248,0.55)',
    fontSize: 9,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  whySub: { color: 'rgba(244,246,248,0.38)', fontSize: 10 },
  externalToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 2,
    gap: 8,
  },
  externalToggleText: {
    flex: 1,
    color: 'rgba(244,246,248,0.62)',
    fontSize: 10.5,
    fontWeight: '700',
  },
  externalChevron: { color: MINT, fontSize: 15, fontWeight: '900' },
  externalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  externalBtn: {
    flexGrow: 1,
    minWidth: '30%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  externalBtnLabel: { color: TEXT, fontSize: 10.5, fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
