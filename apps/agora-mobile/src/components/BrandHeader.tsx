import React, { type ReactElement, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { useProfile } from '@/src/profile/ProfileContext';
import { useAgoraAuth } from '@/src/auth/AuthContext';
import { fetchNotifications } from '@/src/notifications/api';
import { colors, radius, shadow, createThemedStyles, useTheme } from '@/src/theme';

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
  const { scheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { avatarUrl } = useProfile();
  const auth = useAgoraAuth();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      setUnread(0);
      return;
    }
    let active = true;
    const load = () => {
      fetchNotifications({ limit: 1 })
        .then((data) => {
          if (active) setUnread(data.unreadCount);
        })
        .catch(() => undefined);
    };
    void load();
    const timer = setInterval(load, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [auth.status, auth.address]);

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
          <Image
            source={
              scheme === 'dark'
                ? require('../../assets/brand/agora-wordmark-dark.png')
                : require('../../assets/brand/agora-wordmark-light.png')
            }
            style={styles.wordmarkImage}
            resizeMode="contain"
          />
        ) : null}
        <Pressable
          style={styles.bellButton}
          onPress={() => router.push('/notifications')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Notificaciones"
        >
          <SymbolView
            name="bell.fill"
            size={16}
            tintColor={colors.text}
            fallback={<Text style={styles.bellGlyph}>!</Text>}
          />
          {unread > 0 ? (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unread > 99 ? '99+' : unread}</Text>
            </View>
          ) : null}
        </Pressable>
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

const styles = createThemedStyles((colors) => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellGlyph: { color: colors.text, fontSize: 13, fontWeight: '900' },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  bellBadgeText: { color: colors.ink, fontSize: 8, fontWeight: '900' },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.inkBg,
    borderWidth: 1,
    borderColor: colors.inkBg,
    ...shadow.soft,
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inkBg,
  },
  avatarLetter: {
    color: colors.accent,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.6,
  },
  wordmarkImage: { width: 102, height: 34 },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.inkBg,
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
}));
