import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  authenticateBiometric,
  getBiometricEnabled,
  isBiometricSupported,
} from '@/src/security/biometrics';
import { useI18n } from '@/src/i18n';
import { colors, createThemedStyles, useTheme } from '@/src/theme';

/**
 * Bloqueo local opcional con Face ID/Touch ID. Sólo se activa si el usuario lo
 * habilitó en Configuración y el dispositivo soporta biometría.
 */
export function BiometricGate({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  useTheme();
  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabledRef = useRef(false);
  const appState = useRef(AppState.currentState);

  const unlock = useCallback(async () => {
    if (prompting) return;
    setPrompting(true);
    setError(null);
    const ok = await authenticateBiometric(t('Desbloquea Agora Wallet', 'Unlock Agora Wallet'));
    setPrompting(false);
    if (ok) {
      setLocked(false);
    } else {
      setError(t('No se pudo verificar tu identidad. Intenta de nuevo.', 'Could not verify your identity. Try again.'));
    }
  }, [prompting, t]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [enabled, supported] = await Promise.all([
        getBiometricEnabled(),
        isBiometricSupported(),
      ]);
      if (!active) return;
      enabledRef.current = supported && enabled;
      setChecking(false);
      if (enabledRef.current) {
        setLocked(true);
        void unlock();
      }
    })();
    return () => {
      active = false;
    };
  }, [unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = appState.current;
      appState.current = next;
      if (next === 'active' && (prev === 'background' || prev === 'inactive')) {
        void (async () => {
          const enabled = await getBiometricEnabled();
          const supported = await isBiometricSupported();
          enabledRef.current = supported && enabled;
          if (enabledRef.current) {
            setLocked(true);
            void unlock();
          }
        })();
      }
    });
    return () => sub.remove();
  }, [unlock]);

  if (checking) return null;

  if (locked) {
    return (
      <View style={styles.screen}>
        <View style={styles.mark}>
          <Text style={styles.markText}>A</Text>
        </View>
        <Text style={styles.title}>{t('Agora Wallet protegida', 'Agora Wallet protected')}</Text>
        <Text style={styles.subtitle}>
          {t(
            'Usa Face ID o la biometría de tu dispositivo para continuar.',
            'Use Face ID or your device biometrics to continue.',
          )}
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable style={styles.button} onPress={() => void unlock()} disabled={prompting}>
          {prompting ? (
            <ActivityIndicator color={colors.onDark} />
          ) : (
            <Text style={styles.buttonText}>{t('Desbloquear con Face ID', 'Unlock with Face ID')}</Text>
          )}
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.inkBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  markText: { color: colors.onDark, fontWeight: '900', fontSize: 24 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  subtitle: { color: colors.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 300 },
  error: { color: colors.danger, fontSize: 12, textAlign: 'center' },
  button: {
    marginTop: 12,
    backgroundColor: colors.inkBg,
    borderRadius: 999,
    paddingHorizontal: 26,
    paddingVertical: 15,
    minWidth: 230,
    alignItems: 'center',
  },
  buttonText: { color: colors.onDark, fontSize: 11, fontWeight: '900', letterSpacing: 1.4, textTransform: 'uppercase' },
}));
