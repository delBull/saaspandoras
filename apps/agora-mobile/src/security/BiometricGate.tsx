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

/**
 * Bloqueo local opcional con Face ID/Touch ID. Sólo se activa si el usuario lo
 * habilitó en Configuración y el dispositivo soporta biometría.
 */
export function BiometricGate({ children }: { children: React.ReactNode }) {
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
    const ok = await authenticateBiometric('Desbloquea Agora Wallet');
    setPrompting(false);
    if (ok) {
      setLocked(false);
    } else {
      setError('No se pudo verificar tu identidad. Intenta de nuevo.');
    }
  }, [prompting]);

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
        <Text style={styles.title}>Agora Wallet protegida</Text>
        <Text style={styles.subtitle}>
          Usa Face ID o la biometría de tu dispositivo para continuar.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable style={styles.button} onPress={() => void unlock()} disabled={prompting}>
          {prompting ? (
            <ActivityIndicator color="#09090B" />
          ) : (
            <Text style={styles.buttonText}>Desbloquear con Face ID</Text>
          )}
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F6F2',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#09090B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  markText: { color: '#FFFFFF', fontWeight: '900', fontSize: 24 },
  title: { color: '#09090B', fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  subtitle: { color: '#6B7280', fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 300 },
  error: { color: '#B91C1C', fontSize: 12, textAlign: 'center' },
  button: {
    marginTop: 12,
    backgroundColor: '#22C55E',
    borderRadius: 999,
    paddingHorizontal: 26,
    paddingVertical: 15,
    minWidth: 230,
    alignItems: 'center',
  },
  buttonText: { color: '#09090B', fontSize: 14, fontWeight: '800' },
});
