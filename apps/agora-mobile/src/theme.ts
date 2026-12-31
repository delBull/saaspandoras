/**
 * Agora — sistema visual light (inspirado en TMA + Ramp).
 * Fondo crema, superficies blancas, tipografía negra y acento verde de marca.
 */
export const colors = {
  bg: '#F4F6F2',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF0EA',
  border: '#E3E7E0',
  borderStrong: '#CBD3C8',
  text: '#09090B',
  textMuted: '#5F675E',
  textSubtle: '#8A9288',
  emerald: '#16A34A',
  emeraldDark: '#E8F9EE',
  emeraldBorder: '#A7F3D0',
  accent: '#36E55C',
  onAccent: '#FFFFFF',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  // Alias legacy: antes "white" era texto sobre superficie oscura; ahora es
  // texto principal sobre superficie clara para no tocar cada pantalla.
  white: '#09090B',
  black: '#09090B',
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  full: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#09090B',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
} as const;
