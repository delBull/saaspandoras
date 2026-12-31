import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/src/theme';

const ITEMS = [
  { path: '/', label: 'Inicio', icon: 'house.fill', fallback: '⌂' },
  { path: '/catalog', label: 'Catálogo', icon: 'square.grid.2x2.fill', fallback: '▦' },
  { path: '/opportunities', label: 'Ofertas', icon: 'tag.fill', fallback: '◇' },
  { path: '/governance', label: 'DAOs', icon: 'building.columns.fill', fallback: '△' },
  { path: '/wallet', label: 'Wallet', icon: 'wallet.pass.fill', fallback: '▣' },
] as const;

export function BottomNav(_props: { variant?: 'dark' | 'light' }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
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
            <View style={[styles.iconPill, active && styles.iconPillActive]}>
              <SymbolView
                name={item.icon as any}
                size={19}
                tintColor={active ? colors.emerald : colors.textSubtle}
                fallback={<Text style={[styles.glyph, active && styles.active]}>{item.fallback}</Text>}
              />
            </View>
            <Text style={[styles.label, active && styles.active]}>{item.label}</Text>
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
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  iconPill: {
    width: 46,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: { backgroundColor: colors.emeraldDark },
  glyph: { fontSize: 17, fontWeight: '700', color: colors.textSubtle },
  label: { fontSize: 10, fontWeight: '600', color: colors.textSubtle },
  active: { color: colors.text },
});
