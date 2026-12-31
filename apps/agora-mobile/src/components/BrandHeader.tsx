import React, { type ReactElement } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { useProfile } from '@/src/profile/ProfileContext';
import { colors, radius, shadow } from '@/src/theme';

/**
 * Header limpio: avatar circular del usuario (o "A" de Agora por defecto)
 * clickeable para abrir el perfil. Sin logo dentro de la app; el logo queda
 * reservado para app icon/favicons.
 */
export function BrandHeader({
  walletLabel,
  onWalletPress,
  right,
  showWordmark = true,
}: {
  walletLabel?: string;
  onWalletPress?: () => void;
  right?: ReactElement | null;
  showWordmark?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { avatarUrl } = useProfile();

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 16) + 8 }]}>
      <View style={styles.brand}>
        <Pressable
          style={styles.avatarButton}
          onPress={() => router.push('/profile')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Abrir perfil"
        >
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarLetter}>A</Text>
            </View>
          )}
        </Pressable>
        {showWordmark ? (
          <View>
            <Text style={styles.wordmark}>AGORA</Text>
            <Text style={styles.sub}>BY PANDORA&apos;S</Text>
          </View>
        ) : null}
      </View>

      {right ??
        (walletLabel ? (
          <Pressable style={styles.walletPill} onPress={onWalletPress} hitSlop={6}>
            <SymbolView
              name="wallet.pass.fill"
              size={13}
              tintColor={colors.onDark}
              fallback={<Text style={styles.walletIcon}>◈</Text>}
            />
            <Text style={styles.walletText}>{walletLabel}</Text>
          </Pressable>
        ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderWidth: 1,
    borderColor: colors.ink,
    ...shadow.soft,
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  avatarLetter: {
    color: colors.accent,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.6,
  },
  wordmark: {
    color: colors.text,
    fontSize: 21,
    lineHeight: 22,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1,
  },
  sub: {
    color: colors.textSubtle,
    fontSize: 7.5,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.6,
    marginTop: 1,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 42,
  },
  walletIcon: { color: colors.onDark, fontSize: 12 },
  walletText: {
    color: colors.onDark,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
