import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThirdwebProvider } from 'thirdweb/react-native';
import { AgoraAuthProvider } from '@/src/auth/AuthContext';
import { configureNotificationHandler } from '@/src/notifications/push';
import { BiometricGate } from '@/src/security/BiometricGate';
import { colors } from '@/src/theme';

configureNotificationHandler();

export default function RootLayout() {
  return (
    <ThirdwebProvider>
      <SafeAreaProvider>
        <BiometricGate>
          <AgoraAuthProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { fontWeight: '700' },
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
              <Stack.Screen name="settings" options={{ headerShown: false }} />
              <Stack.Screen name="favorites" options={{ headerShown: false }} />
              <Stack.Screen name="hermes" options={{ headerShown: false }} />
            </Stack>
          </AgoraAuthProvider>
        </BiometricGate>
      </SafeAreaProvider>
    </ThirdwebProvider>
  );
}
