import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AGORA_API_BASE_URL } from '@/src/config';

const ENABLED_KEY = 'agora.push.enabled.v1';
const TOKEN_KEY = 'agora.push.token.v1';

export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function isPushEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ENABLED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function getStoredPushToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function resolveEasProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const easConfig = (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig;
  return (
    extra?.eas?.projectId ||
    easConfig?.projectId ||
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    null
  );
}

/**
 * Pide permiso y registra el token Expo push en Core (`/api/v1/me/push/devices`).
 * Requiere `EXPO_PUBLIC_EAS_PROJECT_ID` (o extra.eas.projectId de app config) y
 * credenciales APNs/FCM configuradas en EAS/App Store Connect.
 */
export async function registerForPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!Device.isDevice) {
    return { ok: false, reason: 'Las notificaciones push sólo funcionan en un dispositivo físico.' };
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Agora',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let status = (await Notifications.getPermissionsAsync()).status;
  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== 'granted') {
    return { ok: false, reason: 'Permiso de notificaciones no concedido.' };
  }

  const projectId = resolveEasProjectId();
  if (!projectId) {
    return {
      ok: false,
      reason: 'Falta el proyecto EAS (projectId) para emitir el token push.',
    };
  }

  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const res = await fetch(`${AGORA_API_BASE_URL}/api/v1/me/push/devices`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        token,
        platform: Platform.OS === 'android' ? 'android' : 'ios',
        deviceId: Constants.sessionId || undefined,
        appVersion: Constants.expoConfig?.version || undefined,
      }),
    });
    if (!res.ok) {
      return { ok: false, reason: `No se pudo guardar el token push (HTTP ${res.status}).` };
    }
    await AsyncStorage.setItem(ENABLED_KEY, '1');
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'No se pudo registrar push.',
    };
  }
}

export async function disablePush(): Promise<void> {
  const token = await getStoredPushToken();
  if (token) {
    try {
      await fetch(
        `${AGORA_API_BASE_URL}/api/v1/me/push/devices?token=${encodeURIComponent(token)}`,
        { method: 'DELETE', credentials: 'include' },
      );
    } catch {
      // Best-effort: si falla red, se desactiva localmente y el token expira solo.
    }
  }
  try {
    await AsyncStorage.setItem(ENABLED_KEY, '0');
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // Preferencia local no crítica.
  }
}
