import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useAgoraAuth } from '@/src/auth/AuthContext';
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

const W = {
  bg: '#F5F6F2',
  card: '#FFFFFF',
  cardAlt: '#EEF0EA',
  text: '#09090B',
  muted: '#6B7280',
  subtle: '#9CA3AF',
  border: '#E4E7E0',
  green: '#22C55E',
  greenDark: '#052E16',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
  white: '#FFFFFF',
} as const;

function short(addr: string | null): string {
  if (!addr) return '—';
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

export function SettingsScreen() {
  const router = useRouter();
  const auth = useAgoraAuth();
  const [supported, setSupported] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  const togglePush = useCallback(async (next: boolean) => {
    setPushBusy(true);
    try {
      if (next) {
        const result = await registerForPush();
        if (!result.ok) {
          Alert.alert('Notificaciones push', result.reason);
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

  const toggleBiometric = useCallback(
    async (next: boolean) => {
      setBusy(true);
      try {
        if (next) {
          const ok = await authenticateBiometric('Activa Face ID para Agora Wallet');
          if (!ok) {
            Alert.alert('Face ID no activado', 'No se pudo verificar tu identidad.');
            return;
          }
        }
        await setBiometricEnabled(next);
        setBiometricOn(next);
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  async function shareAddress() {
    if (!auth.address) return;
    try {
      await Share.share({ message: auth.address });
    } catch {
      // Compartir cancelado.
    }
  }

  async function handleSignOut() {
    await auth.signOut();
    router.replace('/wallet');
  }

  async function performDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAgoraAccount();
      try {
        await AsyncStorage.multiRemove([
          'agora.favorites.listings.v1',
          'agora.push.enabled.v1',
          'agora.push.token.v1',
          'agora.biometric.enabled.v1',
          'agora.biometric.prompted.v1',
        ]);
      } catch {
        // La cuenta ya fue eliminada en servidor; limpiar preferencias locales es best-effort.
      }
      await auth.signOut();
      Alert.alert(
        'Cuenta eliminada',
        'Tus datos personales fueron eliminados y tus sesiones revocadas. Los registros contables/ledger se conservan anonimizados por integridad.',
      );
      router.replace('/');
    } catch (err) {
      Alert.alert(
        'No se pudo eliminar la cuenta',
        err instanceof Error ? err.message : 'Intenta de nuevo o escribe a privacy@pandoras.finance.',
      );
    } finally {
      setDeleting(false);
    }
  }

  function confirmDeleteAccount() {
    Alert.alert(
      'Eliminar mi cuenta',
      'Se borrarán tus datos personales, tokens push e identidades vinculadas, y se revocarán tus sesiones. Los registros de ledger/auditoría se conservan anonimizados. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar cuenta',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              '¿Confirmas eliminar tu cuenta?',
              'No podrás recuperar el acceso a esta cuenta de Agora.',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Sí, eliminar',
                  style: 'destructive',
                  onPress: () => void performDeleteAccount(),
                },
              ],
            );
          },
        },
      ],
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>← Volver</Text>
        </Pressable>
        <Text style={styles.topTitle}>Configuración</Text>
        <View style={{ width: 60 }} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>CUENTA AGORA</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Wallet integrada</Text>
            <Text style={styles.rowSub}>{short(auth.address)}</Text>
          </View>
          <Pressable style={styles.pillButton} onPress={() => void shareAddress()}>
            <Text style={styles.pillButtonText}>Compartir</Text>
          </Pressable>
        </View>
        <Text style={styles.helper}>
          Tu wallet está vinculada a tu identidad Agora. Se crea y recupera con tu método de
          acceso (correo, Apple o Google); no guardamos tu llave privada en la app.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>SEGURIDAD</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Face ID / biometría</Text>
            <Text style={styles.rowSub}>
              {supported
                ? 'Desbloquea la app y protege acciones sensibles como reclamar PBOX.'
                : 'No disponible o sin biometría enrolada en este dispositivo.'}
            </Text>
          </View>
          <Switch
            value={biometricOn}
            disabled={!supported || busy}
            onValueChange={(value) => void toggleBiometric(value)}
            trackColor={{ false: '#D1D5DB', true: W.green }}
            thumbColor={W.white}
          />
        </View>
        <View style={styles.divider} />
        <View>
          <Text style={styles.rowTitle}>Verificación en dos pasos (2FA)</Text>
          <Text style={styles.helper}>
            Con correo usas un código OTP de un solo uso en cada acceso; con Apple o Google la
            verificación la gestiona tu proveedor de identidad. Además, si activas Face ID,
            pedimos biometría para desbloquear la app y antes de reclamar PBOX.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>NOTIFICACIONES Y FAVORITOS</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Notificaciones push</Text>
            <Text style={styles.rowSub}>
              Recompensas, estado de claims y novedades de tenants. Requiere permiso del sistema y
              proyecto EAS/APNs configurado.
            </Text>
          </View>
          <Switch
            value={pushOn}
            disabled={pushBusy}
            onValueChange={(value) => void togglePush(value)}
            trackColor={{ false: '#D1D5DB', true: W.green }}
            thumbColor={W.white}
          />
        </View>
        <View style={styles.divider} />
        <Pressable style={styles.row} onPress={() => router.push('/favorites')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Mis favoritos</Text>
            <Text style={styles.rowSub}>Fichas del catálogo guardadas en este dispositivo.</Text>
          </View>
          <Text style={styles.back}>Ver →</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>RECUPERACIÓN DE WALLET</Text>
        <Text style={styles.helper}>
          Para recuperar tu wallet en otro dispositivo, inicia sesión con el mismo correo, Apple o
          Google. thirdweb reconstruye el acceso a tu wallet embebida; Agora nunca recibe ni
          almacena tu llave privada ni una frase semilla.
        </Text>
        <Text style={styles.helper}>
          Si pierdes acceso a tu método de acceso, necesitarás recuperar esa cuenta con tu
          proveedor (correo/Apple/Google) antes de entrar.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>LEGAL Y UTILIDAD</Text>
        <Text style={styles.helper}>
          PBOX es un token de utilidad y participación. No es una inversión, no promete rendimiento
          ni precio y no se redime por dinero fiat. Los reclamos están sujetos a topes diarios y
          pueden pausarse.
        </Text>
        <View style={styles.row}>
          <Pressable
            style={styles.row}
            onPress={() => void Linking.openURL('https://app.pandoras.finance/privacy')}
          >
            <Text style={styles.rowTitle}>Aviso de Privacidad</Text>
          </Pressable>
          <Pressable
            style={[styles.row, { marginLeft: 'auto' }]}
            onPress={() => void Linking.openURL('https://app.pandoras.finance/support')}
          >
            <Text style={styles.rowTitle}>Soporte</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.dangerCard}>
        <Text style={styles.sectionLabel}>ELIMINAR CUENTA</Text>
        <Text style={styles.helper}>
          Borra tus datos personales, revoca tus sesiones, elimina tokens push e identidades
          vinculadas y anonimiza leads asociados. El ledger/auditoría PBOX se conserva
          anonimizado por integridad.
        </Text>
        <Pressable
          style={[styles.deleteButton, deleting && styles.deleteButtonDisabled]}
          onPress={confirmDeleteAccount}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator size="small" color={W.red} />
          ) : (
            <Text style={styles.deleteButtonText}>Eliminar mi cuenta</Text>
          )}
        </Pressable>
      </View>

      <Pressable style={styles.signOutButton} onPress={() => void handleSignOut()}>
        <Text style={styles.signOutText}>Cerrar sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: W.bg },
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 6,
  },
  back: { color: W.muted, fontSize: 13, fontWeight: '600', width: 60 },
  topTitle: { color: W.text, fontSize: 16, fontWeight: '800' },
  card: {
    backgroundColor: W.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: W.border,
    padding: 16,
    gap: 12,
  },
  sectionLabel: {
    color: W.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowTitle: { color: W.text, fontSize: 14, fontWeight: '700' },
  rowSub: { color: W.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  helper: { color: W.muted, fontSize: 12, lineHeight: 18 },
  pillButton: {
    borderRadius: 999,
    backgroundColor: W.text,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillButtonText: { color: W.white, fontSize: 11, fontWeight: '700' },
  divider: { height: 1, backgroundColor: W.border },
  dangerCard: {
    backgroundColor: W.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    gap: 10,
  },
  deleteButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: W.redSoft,
    paddingVertical: 13,
    alignItems: 'center',
  },
  deleteButtonDisabled: { opacity: 0.5 },
  deleteButtonText: { color: W.red, fontSize: 13, fontWeight: '800' },
  signOutButton: {
    borderRadius: 999,
    backgroundColor: W.redSoft,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  signOutText: { color: W.red, fontSize: 14, fontWeight: '800' },
  black: { color: W.text },
});
