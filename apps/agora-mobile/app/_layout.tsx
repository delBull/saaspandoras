import React from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThirdwebProvider } from 'thirdweb/react-native';
import { AgoraAuthProvider } from '@/src/auth/AuthContext';
import { ProfileProvider } from '@/src/profile/ProfileContext';
import { configureNotificationHandler } from '@/src/notifications/push';
import { BiometricGate } from '@/src/security/BiometricGate';
import { BottomNav } from '@/src/components/BottomNav';
import { colors, ThemeProvider, useTheme } from '@/src/theme';

configureNotificationHandler();

const TAB_ROUTES = new Set(['/', '/catalog', '/opportunities', '/governance', '/wallet', '/favorites']);

function RootLayoutInner() {
  const { scheme } = useTheme();
  const pathname = usePathname();
  const isOnboarding = pathname === '/onboarding';
  const showBottomNav = TAB_ROUTES.has(pathname);
  const statusBarStyle = isOnboarding ? 'light' : scheme === 'dark' ? 'light' : 'dark';

  return (
    <ThirdwebProvider>
      <SafeAreaProvider>
          <AgoraAuthProvider>
            <ProfileProvider>
            <BiometricGate>
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <StatusBar style={statusBarStyle} />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { fontWeight: '800' },
                contentStyle: { backgroundColor: colors.bg },
                headerShadowVisible: false,
                statusBarStyle,
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="catalog" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="opportunities" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="governance" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen
                name="onboarding"
                options={{ headerShown: false, animation: 'fade', gestureEnabled: false }}
              />
              <Stack.Screen
                name="listing/[slug]"
                options={{ title: 'Detalle', headerBackTitle: 'Atrás' }}
              />
              <Stack.Screen
                name="notifications"
                options={{ title: 'Notificaciones', headerBackTitle: 'Atrás' }}
              />
              <Stack.Screen name="about" options={{ title: 'Acerca de Agora' }} />
              <Stack.Screen name="wallet" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="profile" options={{ headerShown: false }} />
              <Stack.Screen
                name="transactions"
                options={{ title: 'Historial', headerBackTitle: 'Atrás' }}
              />
              <Stack.Screen
                name="referrals"
                options={{ title: 'Referir amigos', headerBackTitle: 'Atrás' }}
              />
              <Stack.Screen name="contacts" options={{ title: 'Contactos', headerBackTitle: 'Atrás' }} />
              <Stack.Screen name="settings" options={{ headerShown: false }} />
              <Stack.Screen name="favorites" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="hermes" options={{ headerShown: false }} />
            </Stack>
            {showBottomNav ? <BottomNav variant="light" /> : null}
            </View>
            </BiometricGate>
            </ProfileProvider>
          </AgoraAuthProvider>
      </SafeAreaProvider>
    </ThirdwebProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutInner />
    </ThemeProvider>
  );
}
