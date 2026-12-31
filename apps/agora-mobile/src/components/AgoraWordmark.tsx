import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors } from '@/src/theme';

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

const styles = StyleSheet.create({
  wordmark: {
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
});
