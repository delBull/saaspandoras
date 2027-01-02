import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { useI18n } from '@/src/i18n';
import { colors, shadow, createThemedStyles, useTheme } from '@/src/theme';

const ITEMS = [
  { path: '/', labelEs: 'Inicio', labelEn: 'Home', icon: 'house.fill', fallback: '⌂' },
  { path: '/catalog', labelEs: 'Catálogo', labelEn: 'Catalog', icon: 'square.grid.2x2.fill', fallback: '▦' },
  { path: '/opportunities', labelEs: 'Ofertas', labelEn: 'Offers', icon: 'tag.fill', fallback: '◇' },
  { path: '/governance', labelEs: 'DAOs', labelEn: 'DAOs', icon: 'building.columns.fill', fallback: '△' },
  { path: '/wallet', labelEs: 'Wallet', labelEn: 'Wallet', icon: 'wallet.pass.fill', fallback: '▣' },
] as const;

export function BottomNav(_props: { variant?: 'dark' | 'light' }) {
  useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      <View style={styles.nav}>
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
              hitSlop={4}
            >
              {active ? <View style={styles.activePill} /> : null}
              <View style={active ? styles.iconActive : undefined}>
                <SymbolView
                  name={item.icon as any}
                  size={active ? 22 : 21}
                  tintColor={active ? colors.accent : '#A1A1AA'}
                  fallback={
                    <Text style={[styles.glyph, active && styles.glyphActive]}>{item.fallback}</Text>
                  }
                />
              </View>
              <Text style={[styles.label, active ? styles.labelActive : styles.labelIdle]}>
                {t(item.labelEs, item.labelEn)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = createThemedStyles((colors) => ({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    zIndex: 30,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 76,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 38,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: '#27272A',
    ...shadow.pill,
  },
  item: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
  },
  activePill: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 5,
    bottom: 5,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  iconActive: { transform: [{ scale: 1.06 }, { translateY: -1 }] },
  glyph: { fontSize: 18, fontWeight: '800', color: '#A1A1AA' },
  glyphActive: { color: colors.accent },
  label: {
    fontSize: 7.5,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  labelActive: { color: colors.onDark },
  labelIdle: { color: 'transparent' },
}));
