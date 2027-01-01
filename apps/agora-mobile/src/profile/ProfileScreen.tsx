import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import * as ImagePicker from 'expo-image-picker';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { useProfile } from '@/src/profile/ProfileContext';
import { fetchPasskeyStatus } from '@/src/profile/api';
import {
  clearProfileLocalData,
  type DefaultCurrency,
  type ProfileLanguage,
} from '@/src/profile/storage';
import { OptionSheet } from '@/src/profile/OptionSheet';
import { deleteAgoraAccount } from '@/src/wallet/accountApi';
import {
  disablePush,
  isPushEnabled,
  registerForPush,
} from '@/src/notifications/push';
import {
  authenticateBiometric,
  getBiometricEnabled,
  isBiometricSupported,
  setBiometricEnabled,
} from '@/src/security/biometrics';
import { useI18n } from '@/src/i18n';
import { useCurrency } from '@/src/currency/useCurrency';
import { colors, radius, shadow, typography, createThemedStyles, useTheme } from '@/src/theme';

function shortAddress(addr: string | null | undefined, size = 5): string {
  if (!addr) return '—';
  if (addr.length <= size * 2 + 2) return addr;
  return `${addr.slice(0, size + 2)}…${addr.slice(-size)}`;
}

const HELP_URL = 'https://app.pandoras.finance/support';
const PRIVACY_URL = 'https://app.pandoras.finance/privacy';
const SUPPORT_EMAIL = 'soporte@pandoras.finance';

export function ProfileScreen() {
  const { scheme, setScheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const auth = useAgoraAuth();
  const { t } = useI18n();
  const currency = useCurrency();
  const {
    profile,
    avatarUrl,
    error: profileError,
    refreshProfile,
    uploadAvatar,
    refreshing,
    preferences: prefs,
    preferencesSyncing,
    preferencesError,
    updatePreferences,
    clearProfileCache,
  } = useProfile();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [supported, setSupported] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [currencySheet, setCurrencySheet] = useState(false);
  const [languageSheet, setLanguageSheet] = useState(false);
  const [passkey, setPasskey] = useState<{
    state: 'loading' | 'ready' | 'error';
    hasPasskey: boolean;
  }>({ state: 'loading', hasPasskey: false });

  useEffect(() => {
    let active = true;
    (async () => {
      const [sup, pref, pushPref] = await Promise.all([
        isBiometricSupported(),
        getBiometricEnabled(),
        isPushEnabled(),
      ]);
      if (!active) return;
      setSupported(sup);
      setBiometricOn(sup && pref);
      setPushOn(pushPref);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      setPasskey({ state: 'ready', hasPasskey: false });
      return;
    }
    let active = true;
    setPasskey({ state: 'loading', hasPasskey: false });
    void fetchPasskeyStatus()
      .then((res) => {
        if (active) setPasskey({ state: 'ready', hasPasskey: res.hasPasskey });
      })
      .catch(() => {
        if (active) setPasskey({ state: 'error', hasPasskey: false });
      });
    return () => {
      active = false;
    };
  }, [auth.status]);

  const updatePrefs = useCallback(
    async (patch: Parameters<typeof updatePreferences>[0]) => {
      await updatePreferences(patch);
    },
    [updatePreferences],
  );

  const pickAvatar = useCallback(async () => {
    if (auth.status !== 'authenticated' || uploadingAvatar) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        t('Permiso de fotos', 'Photos permission'),
        t(
          'Activa el acceso a tu biblioteca de fotos en Ajustes del sistema para elegir un avatar.',
          'Allow photo library access in system Settings to choose an avatar.',
        ),
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const rawType = asset.mimeType || (asset.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
    const type = ['image/jpeg', 'image/png', 'image/webp'].includes(rawType) ? rawType : 'image/jpeg';
    const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const name = `avatar.${ext}`;
    setUploadingAvatar(true);
    try {
      await uploadAvatar({ uri: asset.uri, name, type });
    } catch (err) {
      Alert.alert(
        t('No se pudo actualizar la foto', 'Could not update photo'),
        err instanceof Error ? err.message : t('Intenta de nuevo en unos momentos.', 'Please try again shortly.'),
      );
    } finally {
      setUploadingAvatar(false);
    }
  }, [auth.status, uploadAvatar, uploadingAvatar]);

  const toggleBiometric = useCallback(async (next: boolean) => {
    setBiometricBusy(true);
    try {
      if (next) {
        const ok = await authenticateBiometric(t('Activa Face ID para Agora', 'Enable Face ID for Agora'));
        if (!ok) {
          Alert.alert(t('Face ID no activado', 'Face ID not enabled'), t('No se pudo verificar tu identidad.', 'Could not verify your identity.'));
          return;
        }
      }
      await setBiometricEnabled(next);
      setBiometricOn(next);
    } finally {
      setBiometricBusy(false);
    }
  }, []);

  const togglePush = useCallback(async (next: boolean) => {
    setPushBusy(true);
    try {
      if (next) {
        const result = await registerForPush();
        if (!result.ok) {
          Alert.alert(t('Notificaciones push', 'Push notifications'), result.reason);
          return;
        }
        setPushOn(true);
      } else {
        await disablePush();
        setPushOn(false);
      }
    } finally {
      setPushBusy(false);
    }
  }, []);

  async function shareWallet() {
    if (!auth.address) return;
    try {
      await Linking.openURL(`https://basescan.org/address/${auth.address}`);
    } catch {
      // Si el navegador no abre, no bloqueamos la UI.
    }
  }

  async function handleSignOut() {
    await clearProfileCache();
    await auth.signOut();
    router.replace('/wallet');
  }

  async function performDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAgoraAccount();
      await clearProfileLocalData().catch(() => undefined);
      await clearProfileCache();
      await auth.signOut();
      Alert.alert(
        t('Cuenta eliminada', 'Account deleted'),
        t(
          'Tus datos personales fueron eliminados y tus sesiones revocadas. Los registros contables/ledger se conservan anonimizados por integridad.',
          'Your personal data was deleted and your sessions revoked. Ledger/accounting records are kept anonymized for integrity.',
        ),
      );
      router.replace('/');
    } catch (err) {
      Alert.alert(
        t('No se pudo eliminar la cuenta', 'Could not delete account'),
        err instanceof Error ? err.message : t('Intenta de nuevo o escribe a privacy@pandoras.finance.', 'Try again or email privacy@pandoras.finance.'),
      );
    } finally {
      setDeleting(false);
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      t('Eliminar mi cuenta', 'Delete my account'),
      t(
        'Se borrarán tus datos personales, tokens push e identidades vinculadas, y se revocarán tus sesiones. Los registros de ledger/auditoría se conservan anonimizados. Esta acción no se puede deshacer.',
        'Your personal data, push tokens and linked identities will be deleted, and your sessions revoked. Ledger/audit records are kept anonymized. This action cannot be undone.',
      ),
      [
        { text: t('Cancelar', 'Cancel'), style: 'cancel' },
        {
          text: t('Eliminar cuenta', 'Delete account'),
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              t('¿Confirmas eliminar tu cuenta?', 'Confirm deleting your account?'),
              t('No podrás recuperar el acceso a esta cuenta de Agora.', 'You will not be able to regain access to this Agora account.'),
              [
                { text: t('Cancelar', 'Cancel'), style: 'cancel' },
                { text: t('Sí, eliminar', 'Yes, delete'), style: 'destructive', onPress: () => void performDeleteAccount() },
              ],
            );
          },
        },
      ],
    );
  }

  const topBar = (
    <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 16) + 6 }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        hitSlop={10}
        style={styles.backHit}
      >
        <Text style={styles.back}>← {t('VOLVER', 'BACK')}</Text>
      </Pressable>
      <Text style={styles.topTitle}>{t('PERFIL', 'PROFILE')}</Text>
      <View style={{ width: 64 }} />
    </View>
  );

  if (auth.status !== 'authenticated') {
    return (
      <View style={styles.screen}>
        {topBar}
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.guestHero}>
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarLetter}>A</Text>
            </View>
            <Text style={styles.guestTitle}>{t('TU PERFIL', 'YOUR PROFILE')}{'\n'}{t('EN AGORA.', 'ON AGORA.')}</Text>
            <Text style={styles.guestText}>
              {t(
                'Inicia sesión para personalizar tu avatar, ver tu wallet, referidos, historial y preferencias.',
                'Sign in to customize your avatar and see your wallet, referrals, history and preferences.',
              )}
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => router.push('/wallet')}>
              <Text style={styles.primaryBtnText}>{t('INICIAR SESIÓN', 'SIGN IN')}</Text>
            </Pressable>
          </View>

          <Section title={t('APARIENCIA', 'APPEARANCE')}>
            <ToggleRow
              icon="moon.fill"
              label={t('Tema oscuro', 'Dark theme')}
              hint={t('Cambia la apariencia de Agora en este dispositivo.', 'Change how Agora looks on this device.')}
              value={scheme === 'dark'}
              onValueChange={(v) => setScheme(v ? 'dark' : 'light')}
              last
            />
          </Section>

          <Section title={t('AYUDA Y LEGAL', 'HELP & LEGAL')}>
            <Row
              icon="questionmark.circle.fill"
              label={t('Centro de ayuda', 'Help center')}
              hint={t('Preguntas frecuentes y guías', 'FAQs and guides')}
              onPress={() => void Linking.openURL(HELP_URL)}
              last
            />
          </Section>
        </ScrollView>
      </View>
    );
  }

  const wallet = auth.address || profile?.walletAddress || null;
  const displayName =
    profile?.name?.trim() ||
    profile?.username?.trim() ||
    (wallet ? shortAddress(wallet) : t('USUARIO AGORA', 'AGORA USER'));

  return (
    <View style={styles.screen}>
      {topBar}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshProfile()}
            tintColor={colors.cyan}
          />
        }
      >
        <View style={styles.heroCard}>
          <View style={styles.heroGlow} />
          <Pressable
            style={styles.avatarWrap}
            onPress={() => void pickAvatar()}
            disabled={uploadingAvatar}
            accessibilityRole="button"
            accessibilityLabel={t('Cambiar foto de perfil', 'Change profile photo')}
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarLetter}>A</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color={colors.onDark} />
              ) : (
                <SymbolView
                  name="camera.fill"
                  size={12}
                  tintColor={colors.onDark}
                  fallback={<Text style={{ color: colors.onDark, fontSize: 10 }}>+</Text>}
                />
              )}
            </View>
          </Pressable>

          <Text style={styles.profileName} numberOfLines={1}>
            {displayName}
          </Text>
          {profile?.username ? (
            <Text style={styles.profileHandle}>
              @{profile.username}{prefs.usernamePrivate ? ` · ${t('Privado', 'Private')}` : ''}
            </Text>
          ) : null}
          {profile?.email ? <Text style={styles.profileEmail}>{profile.email}</Text> : null}
          <Text style={styles.profileWallet}>{shortAddress(wallet, 6)}</Text>

          <Pressable
            style={[styles.photoBtn, uploadingAvatar && styles.disabled]}
            onPress={() => void pickAvatar()}
            disabled={uploadingAvatar}
          >
            <Text style={styles.photoBtnText}>
              {uploadingAvatar ? t('SUBIENDO FOTO…', 'UPLOADING PHOTO…') : t('CAMBIAR FOTO DE PERFIL', 'CHANGE PROFILE PHOTO')}
            </Text>
          </Pressable>
          {profileError ? <Text style={styles.inlineError}>{profileError}</Text> : null}
          <Text style={styles.heroHint}>
            {t(
              'Tu foto reemplaza la letra A en el inicio. Sin foto, se muestra la A de Agora.',
              'Your photo replaces the A on Home. Without a photo, Agora’s A is shown.',
            )}
          </Text>
        </View>

        <Section title="WALLET">
          <Row
            icon="wallet.pass.fill"
            label={t('Dirección de wallet', 'Wallet address')}
            value={shortAddress(wallet, 6)}
            hint={t('Abrir en BaseScan', 'Open in BaseScan')}
            onPress={() => void shareWallet()}
            last={false}
          />
          <Row
            icon="clock.arrow.circlepath"
            label={t('Historial de transacciones', 'Transaction history')}
            hint={t('Reclamos PBOX y transacciones on-chain', 'PBOX claims and on-chain transactions')}
            onPress={() => router.push('/transactions')}
            last={false}
          />
          <Row
            icon="person.2.fill"
            label={t('Referir amigos', 'Refer friends')}
            hint={t('Tu enlace, invitados y estado', 'Your link, invitees and status')}
            onPress={() => router.push('/referrals')}
            last={false}
          />
          <Row
            icon="person.crop.circle.badge.plus"
            label={t('Contactos', 'Contacts')}
            hint={t('Guardados en este dispositivo', 'Saved on this device')}
            onPress={() => router.push('/contacts')}
            last
          />
        </Section>

        <Section title={t('RECUPERACIÓN Y PRIVACIDAD', 'RECOVERY & PRIVACY')}>
          <Row
            icon="key.fill"
            label={t('Frase de recuperación', 'Recovery phrase')}
            value={t('No custodial', 'Non-custodial')}
            onPress={() =>
              Alert.alert(
                t('Frase de recuperación', 'Recovery phrase'),
                t(
                  'Agora usa una wallet embebida de thirdweb: se recupera con tu método de acceso (correo, Apple, Google o passkey). No mostramos ni almacenamos una frase semilla en la app.',
                  'Agora uses a thirdweb embedded wallet: it is recovered with your sign-in method (email, Apple, Google or passkey). We never show or store a seed phrase in the app.',
                ),
              )
            }
            last={false}
          />
          <ToggleRow
            icon="envelope.fill"
            label={t('Recuperación con correo', 'Email recovery')}
            hint={
              profile?.email
                ? t(
                    'Guarda tu preferencia para recuperar el acceso con tu correo registrado cuando esté vinculado a tu cuenta.',
                    'Save your preference to recover access with your registered email when linked to your account.',
                  )
                : t(
                    'Tu cuenta no tiene correo vinculado; inicia sesión con correo para habilitar esta opción.',
                    'Your account has no linked email; sign in with email to enable this option.',
                  )
            }
            value={prefs.emailRecoveryEnabled}
            disabled={!profile?.email}
            onValueChange={(v) => void updatePrefs({ emailRecoveryEnabled: v })}
            last={false}
          />
          <Row
            icon="person.badge.key.fill"
            label={t('Recuperación con passkey', 'Passkey recovery')}
            value={
              passkey.state === 'loading'
                ? t('Consultando…', 'Checking…')
                : passkey.state === 'error'
                  ? t('No disponible', 'Unavailable')
                  : passkey.hasPasskey
                    ? t('Vinculada', 'Linked')
                    : t('No vinculada', 'Not linked')
            }
            onPress={() =>
              Alert.alert(
                t('Recuperación con passkey', 'Passkey recovery'),
                passkey.hasPasskey
                  ? t(
                      'Tu cuenta tiene una passkey vinculada para recuperar el acceso desde este dominio.',
                      'Your account has a linked passkey to recover access from this domain.',
                    )
                  : t(
                      'Aún no hay una passkey vinculada. Vincúlala desde Seguridad de tu cuenta en la web de Pandora’s; el estado se sincroniza con esta sesión.',
                      'No passkey is linked yet. Link one from Account Security on Pandora’s web; the status syncs with this session.',
                    ),
                [
                  { text: t('Cerrar', 'Close'), style: 'cancel' },
                  {
                    text: t('Abrir web', 'Open web'),
                    onPress: () => void Linking.openURL('https://app.pandoras.finance/auth'),
                  },
                ],
              )
            }
            last={false}
          />
          <ToggleRow
            icon="eye.slash.fill"
            label={t('Usuario privado', 'Private username')}
            hint={t(
              'Oculta tu nombre de usuario en superficies públicas donde el perfil sea visible.',
              'Hide your username on public surfaces where a profile is visible.',
            )}
            value={prefs.usernamePrivate}
            onValueChange={(v) => void updatePrefs({ usernamePrivate: v })}
            last
          />
        </Section>

        <Section title={t('PREFERENCIAS', 'PREFERENCES')}>
          <ToggleRow
            icon="moon.fill"
            label={t('Tema oscuro', 'Dark theme')}
            hint={t('Cambia la apariencia de Agora en este dispositivo.', 'Change how Agora looks on this device.')}
            value={scheme === 'dark'}
            onValueChange={(v) => setScheme(v ? 'dark' : 'light')}
            last={false}
          />
          <Row
            icon="dollarsign.circle.fill"
            label={t('Moneda predeterminada', 'Default currency')}
            value={`${prefs.defaultCurrency} · ${currency.currencyName(prefs.defaultCurrency)}`}
            onPress={() => setCurrencySheet(true)}
            last={false}
          />
          <Row
            icon="globe"
            label={t('Idioma', 'Language')}
            value={prefs.language === 'es' ? 'Español' : 'English'}
            onPress={() => setLanguageSheet(true)}
            last={false}
          />
          <Row
            icon="hand.raised.fill"
            label={t('Privacidad y términos', 'Privacy & terms')}
            value={t('Aceptados al crear tu cuenta', 'Accepted when creating your account')}
            onPress={() =>
              Alert.alert(
                t('Consentimientos requeridos', 'Required consents'),
                t(
                  'Para usar Agora necesitas aceptar el Aviso de Privacidad y los términos de uso; al enviar una solicitud a un tenant aceptas que ese equipo te contacte sobre tu solicitud. Los consentimientos de abajo (comunicaciones por correo y analítica) son opcionales, vienen desactivados y puedes cambiarlos cuando quieras.',
                  'To use Agora you must accept the Privacy Notice and terms of use; when submitting a request to a tenant you consent to that team contacting you about it. The consents below (email communications and analytics) are optional, off by default, and you can change them anytime.',
                ),
              )
            }
            last={false}
          />
          <ToggleRow
            icon="envelope.open.fill"
            label={t('Comunicaciones por correo', 'Email communications')}
            hint={t(
              'Opcional. Acepto recibir novedades, ofertas y eventos de Agora por correo. Puedo retirarlo cuando quiera.',
              'Optional. I agree to receive Agora news, offers and events by email. I can opt out anytime.',
            )}
            value={prefs.marketingConsent}
            onValueChange={(v) => void updatePrefs({ marketingConsent: v })}
            last={false}
          />
          <ToggleRow
            icon="chart.bar.fill"
            label={t('Analítica de uso', 'Usage analytics')}
            hint={t(
              'Opcional. Acepto que Agora use métricas agregadas y anónimas para mejorar la app.',
              'Optional. I agree that Agora may use aggregated, anonymous metrics to improve the app.',
            )}
            value={prefs.analyticsConsent}
            onValueChange={(v) => void updatePrefs({ analyticsConsent: v })}
            last
          />
          {currency.error ? (
            <Text style={styles.sectionNote}>
              {t(
                'No se pudieron cargar los tipos de cambio; se muestran los precios originales de cada ficha.',
                'Exchange rates could not be loaded; each listing’s original price is shown.',
              )}
            </Text>
          ) : null}
          {currency.rates ? (
            <Text style={styles.sectionNote}>
              {t('Tipos de cambio: open.er-api.com', 'Exchange rates: open.er-api.com')}
            </Text>
          ) : null}
          <Text style={[styles.sectionNote, preferencesError && styles.syncError]}>
            {preferencesError
              ? preferencesError
              : preferencesSyncing
                ? t('Sincronizando preferencias con tu cuenta…', 'Syncing preferences with your account…')
                : t(
                    'Preferencias sincronizadas con tu cuenta y guardadas en este dispositivo.',
                    'Preferences synced with your account and saved on this device.',
                  )}
          </Text>
        </Section>

        <Section title={t('CUENTA', 'ACCOUNT')}>
          <ToggleRow
            icon="faceid"
            label={t('Face ID / biometría', 'Face ID / biometrics')}
            hint={
              supported
                ? t(
                    'Desbloquea la app y protege acciones sensibles como reclamar PBOX.',
                    'Unlocks the app and protects sensitive actions like claiming PBOX.',
                  )
                : t(
                    'No disponible o sin biometría enrolada en este dispositivo.',
                    'Unavailable or no biometrics enrolled on this device.',
                  )
            }
            value={biometricOn}
            disabled={!supported || biometricBusy}
            onValueChange={(v) => void toggleBiometric(v)}
            last={false}
          />
          <ToggleRow
            icon="bell.badge.fill"
            label={t('Notificaciones push', 'Push notifications')}
            hint={t('Recompensas, estado de claims y novedades de tenants.', 'Rewards, claim status and tenant news.')}
            value={pushOn}
            disabled={pushBusy}
            onValueChange={(v) => void togglePush(v)}
            last={false}
          />
          <Row
            icon="lock.shield.fill"
            label={t('Verificación en dos pasos', 'Two-step verification')}
            value={t('OTP por correo o tu proveedor', 'Email OTP or your provider')}
            onPress={() =>
              Alert.alert(
                t('Verificación en dos pasos (2FA)', 'Two-step verification (2FA)'),
                t(
                  'Con correo usas un código OTP de un solo uso en cada acceso; con Apple o Google la verificación la gestiona tu proveedor de identidad. Si activas Face ID, pedimos biometría para desbloquear la app y antes de reclamar PBOX.',
                  'With email you use a one-time OTP code on each sign-in; with Apple or Google verification is handled by your identity provider. If Face ID is enabled, we ask for biometrics to unlock the app and before claiming PBOX.',
                ),
              )
            }
            last
          />
        </Section>

        <Section title={t('AYUDA Y LEGAL', 'HELP & LEGAL')}>
          <Row
            icon="questionmark.circle.fill"
            label={t('Centro de ayuda', 'Help center')}
            hint={t('Preguntas frecuentes y guías', 'FAQs and guides')}
            onPress={() => void Linking.openURL(HELP_URL)}
            last={false}
          />
          <Row
            icon="envelope.fill"
            label={t('Contactar soporte', 'Contact support')}
            hint={SUPPORT_EMAIL}
            onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            last={false}
          />
          <Row
            icon="hand.raised.fill"
            label={t('Aviso de privacidad', 'Privacy notice')}
            onPress={() => void Linking.openURL(PRIVACY_URL)}
            last={false}
          />
          <Row
            icon="info.circle.fill"
            label={t('Acerca de Agora y PBOX', 'About Agora and PBOX')}
            onPress={() => router.push('/about')}
            last
          />
        </Section>

        <View style={styles.sessionCard}>
          <Text style={styles.sessionLabel}>{t('SESIÓN', 'SESSION')}</Text>
          <Text style={styles.sessionText}>
            {t(
              'Cierra sesión en este dispositivo o elimina tu cuenta de Agora. La eliminación borra tus datos personales, revoca sesiones y conserva el ledger PBOX anonimizado.',
              'Sign out on this device or delete your Agora account. Deletion erases your personal data, revokes sessions and keeps the PBOX ledger anonymized.',
            )}
          </Text>
          <Pressable style={styles.signOutBtn} onPress={() => void handleSignOut()}>
            <Text style={styles.signOutBtnText}>{t('CERRAR SESIÓN', 'SIGN OUT')}</Text>
          </Pressable>
          <Pressable
            style={[styles.deleteBtn, deleting && styles.disabled]}
            onPress={confirmDeleteAccount}
            disabled={deleting}
          >
            {deleting ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Text style={styles.deleteBtnText}>{t('ELIMINAR MI CUENTA', 'DELETE MY ACCOUNT')}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <OptionSheet
        visible={currencySheet}
        title={t('MONEDA PREDETERMINADA', 'DEFAULT CURRENCY')}
        selected={prefs.defaultCurrency}
        onClose={() => setCurrencySheet(false)}
        onSelect={(value: DefaultCurrency) => void updatePrefs({ defaultCurrency: value })}
        options={currency.currencyOptions}
      />
      <OptionSheet
        visible={languageSheet}
        title={t('IDIOMA', 'LANGUAGE')}
        selected={prefs.language}
        onClose={() => setLanguageSheet(false)}
        onSelect={(value: ProfileLanguage) => void updatePrefs({ language: value })}
        options={[
          { value: 'es', label: 'Español', hint: t('Interfaz completa', 'Full interface') },
          { value: 'en', label: 'English', hint: t('Interfaz completa', 'Full interface') },
        ]}
      />
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  // El workspace mezcla @types/react 18 (raíz) y 19 (app); `children` de RN usa
  // la variante raíz, así que evitamos anotarlo con ReactNode local.
  children: any;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  label,
  hint,
  value,
  onPress,
  last,
}: {
  icon: string;
  label: string;
  hint?: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      style={[styles.row, !last && styles.rowBorder]}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={styles.rowIcon}>
        <SymbolView
          name={icon as any}
          size={17}
          tintColor={colors.ink}
          fallback={<Text style={styles.rowGlyph}>◆</Text>}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {value ? (
          <Text style={styles.rowValue} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      {onPress ? <Text style={styles.chevron}>›</Text> : null}
    </Pressable>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  value,
  onValueChange,
  disabled,
  last,
}: {
  icon: string;
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowIcon}>
        <SymbolView
          name={icon as any}
          size={17}
          tintColor={colors.ink}
          fallback={<Text style={styles.rowGlyph}>◆</Text>}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: '#D4D4D8', true: colors.emerald }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: colors.bg,
  },
  backHit: { width: 64 },
  back: {
    color: colors.textMuted,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  topTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.4,
  },
  content: { paddingHorizontal: 20, paddingBottom: 72, gap: 18 },

  guestHero: {
    marginTop: 48,
    alignItems: 'center',
    gap: 14,
  },
  guestTitle: {
    ...typography.display,
    fontSize: 30,
    lineHeight: 31,
    textAlign: 'center',
  },
  guestText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 300,
  },

  heroCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    ...shadow.card,
  },
  heroGlow: {
    position: 'absolute',
    right: -50,
    top: -60,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: colors.cyan,
    opacity: 0.07,
  },
  avatarWrap: {
    width: 92,
    height: 92,
    borderRadius: 46,
    marginBottom: 8,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 46,
    backgroundColor: colors.surfaceAlt,
  },
  avatarFallback: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: colors.accent,
    fontSize: 44,
    lineHeight: 48,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.4,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.inkBg,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.6,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  profileHandle: {
    color: colors.cyan,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  profileEmail: { color: colors.textMuted, fontSize: 12 },
  profileWallet: {
    color: colors.textSubtle,
    fontSize: 10,
    fontFamily: 'Menlo',
    marginTop: 2,
  },
  photoBtn: {
    marginTop: 12,
    backgroundColor: colors.inkBg,
    borderRadius: radius.lg,
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  photoBtnText: { ...typography.pillButton, fontSize: 9.5 },
  disabled: { opacity: 0.45 },
  inlineError: { color: colors.danger, fontSize: 11, textAlign: 'center', marginTop: 4 },
  heroHint: {
    color: colors.textSubtle,
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
  },

  section: { gap: 8 },
  sectionLabel: {
    ...typography.sectionTitle,
    fontSize: 11,
    color: colors.textMuted,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...shadow.soft,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowGlyph: { color: colors.ink, fontSize: 13, fontWeight: '900' },
  rowLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  rowValue: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  rowHint: { color: colors.textSubtle, fontSize: 10.5, lineHeight: 15, marginTop: 2 },
  chevron: { color: colors.textSubtle, fontSize: 22, fontWeight: '300', marginLeft: 4 },
  sectionNote: {
    color: colors.textSubtle,
    fontSize: 10,
    lineHeight: 15,
    paddingBottom: 12,
    paddingTop: 2,
  },
  syncError: { color: colors.danger },

  sessionCard: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    gap: 11,
    ...shadow.soft,
  },
  sessionLabel: {
    ...typography.sectionTitle,
    fontSize: 11,
    color: colors.textMuted,
  },
  sessionText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  signOutBtn: {
    borderRadius: radius.lg,
    backgroundColor: colors.inkBg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  signOutBtnText: { ...typography.pillButton, fontSize: 9.5 },
  deleteBtn: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: colors.dangerBg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteBtnText: {
    color: colors.danger,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  primaryBtn: {
    borderRadius: radius.lg,
    backgroundColor: colors.inkBg,
    paddingVertical: 15,
    paddingHorizontal: 34,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: { ...typography.pillButton, fontSize: 9.5 },
}));
