import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThirdwebProvider } from 'thirdweb/react-native';
import { AgoraAuthProvider } from '@/src/auth/AuthContext';
import { ProfileProvider } from '@/src/profile/ProfileContext';
import { configureNotificationHandler } from '@/src/notifications/push';
import { BiometricGate } from '@/src/security/BiometricGate';
import { colors, ThemeProvider, useTheme } from '@/src/theme';

configureNotificationHandler();

function RootLayoutInner() {
  const { scheme } = useTheme();
  return (
    <ThirdwebProvider>
      <SafeAreaProvider>
          <AgoraAuthProvider>
            <ProfileProvider>
            <BiometricGate>
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { fontWeight: '800' },
                contentStyle: { backgroundColor: colors.bg },
                headerShadowVisible: false,
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="catalog" options={{ headerShown: false }} />
              <Stack.Screen name="opportunities" options={{ headerShown: false }} />
              <Stack.Screen name="governance" options={{ headerShown: false }} />
              <Stack.Screen
                name="listing/[slug]"
                options={{ title: 'Detalle', headerBackTitle: 'Atrás' }}
              />
              <Stack.Screen name="about" options={{ title: 'Acerca de Agora' }} />
              <Stack.Screen name="wallet" options={{ headerShown: false }} />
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
              <Stack.Screen name="favorites" options={{ headerShown: false }} />
              <Stack.Screen name="hermes" options={{ headerShown: false }} />
            </Stack>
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
