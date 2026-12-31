import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ITEMS = [
  { path: '/', label: 'Inicio', glyph: '⌂' },
  { path: '/catalog', label: 'Catálogo', glyph: '◫' },
  { path: '/opportunities', label: 'Ofertas', glyph: '◇' },
  { path: '/governance', label: 'DAOs', glyph: '△' },
  { path: '/wallet', label: 'Wallet', glyph: '▣' },
] as const;

export function BottomNav({ variant = 'dark' }: { variant?: 'dark' | 'light' }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const dark = variant === 'dark';

  return (
    <View
      style={[
        styles.bar,
        dark ? styles.barDark : styles.barLight,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {ITEMS.map((item) => {
        const active =
          item.path === '/'
            ? pathname === '/' || pathname === ''
            : pathname === item.path || pathname.startsWith(`${item.path}/`);
        return (
          <Pressable
            key={item.path}
            style={styles.item}
            onPress={() => {
              if (!active) router.replace(item.path);
            }}
            hitSlop={6}
          >
            <Text
              style={[
                styles.glyph,
                dark ? styles.textMutedDark : styles.textMutedLight,
                active && (dark ? styles.activeDark : styles.activeLight),
              ]}
            >
              {item.glyph}
            </Text>
            <Text
              style={[
                styles.label,
                dark ? styles.textMutedDark : styles.textMutedLight,
                active && (dark ? styles.activeDark : styles.activeLight),
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  barDark: { backgroundColor: '#0b0b0f', borderTopColor: '#27272a' },
  barLight: { backgroundColor: '#FFFFFF', borderTopColor: '#E4E7E0' },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4 },
  glyph: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 10, fontWeight: '600' },
  textMutedDark: { color: '#71717a' },
  textMutedLight: { color: '#9CA3AF' },
  activeDark: { color: '#34d399' },
  activeLight: { color: '#09090B' },
});
