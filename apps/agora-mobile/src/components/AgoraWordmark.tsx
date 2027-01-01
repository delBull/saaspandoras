import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors, createThemedStyles, useTheme } from '@/src/theme';

/** Wordmark AGORA en tipografía gruesa de marca para secciones y tarjetas. */
export function AgoraWordmark({
  size = 26,
  color = colors.text,
  style,
}: {
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  useTheme();
  return (
    <Text
      style={[
        styles.wordmark,
        {
          fontSize: size,
          lineHeight: size * 1.02,
          letterSpacing: -(size * 0.045),
          color,
        },
        style,
      ]}
    >
      AGORA
    </Text>
  );
}

const styles = createThemedStyles((colors) => ({
  wordmark: {
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
}));
