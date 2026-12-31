import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Agora — sistema visual premium: ADN de la TMA de Pandora's (blancos, zinc,
 * tipografía black italic uppercase, cyan y radios de 2.5rem) mezclado con la
 * simpleza y el aire de Ramp.
 */
export const colors = {
  bg: '#FDFDFD',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F7F8',
  border: '#F1F1F3',
  borderStrong: '#E4E4E7',
  text: '#18181B',
  textMuted: '#71717A',
  textSubtle: '#A1A1AA',
  ink: '#18181B',
  inkSoft: '#27272A',
  onDark: '#FFFFFF',
  emerald: '#16A34A',
  emeraldDark: '#ECFDF3',
  emeraldBorder: '#BBF7D0',
  accent: '#36E55C',
  cyan: '#06B6D4',
  cyanSoft: '#ECFEFF',
  cyanBorder: '#CFFAFE',
  onAccent: '#FFFFFF',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  // Alias legacy: antes "white" era texto sobre superficie oscura; ahora es
  // texto principal sobre superficie clara para no tocar cada pantalla.
  white: '#18181B',
  black: '#18181B',
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  card: 40,
  full: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 3,
  } satisfies ViewStyle,
  soft: {
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  } satisfies ViewStyle,
  pill: {
    shadowColor: '#000000',
    shadowOpacity: 0.26,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  } satisfies ViewStyle,
} as const;

/** Tokens tipográficos de la TMA: black, itálica y mayúsculas. */
export const typography = {
  eyebrow: {
    color: colors.textSubtle,
    fontSize: 10,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  micro: {
    color: colors.textSubtle,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  display: {
    color: colors.text,
    fontSize: 36,
    lineHeight: 38,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.4,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  sectionTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  } satisfies TextStyle,
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  } satisfies TextStyle,
  body: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
  } satisfies TextStyle,
  pillButton: {
    color: colors.onDark,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  } satisfies TextStyle,
} as const;
