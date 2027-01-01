import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, createThemedStyles, useTheme } from '@/src/theme';

/**
 * Franja superior del color de fondo para que el contenido scrolleado no choque
 * con la barra de estado (reloj/batería) cuando el header sale de pantalla.
 */
export function StatusBarScrim() {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      style={[styles.scrim, { height: insets.top + 4 }]}
    />
  );
}

const styles = createThemedStyles((colors) => ({
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bg,
    zIndex: 20,
  },
}));
