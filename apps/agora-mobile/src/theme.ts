import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ImageStyle,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Agora — sistema visual premium (ADN TMA + Ramp) con temas light/dark.
 * Los estilos se construyen con `createThemedStyles(factory)` para tener
 * un stylesheet por tema y un Proxy que resuelve el activo en cada render.
 */
const lightColors = {
  // Identidad Agora 2027 — mint #20F2D5, azul #107CF4, tinta #090B10
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F3',
  border: '#E8E8E8',
  borderStrong: '#D3D7DE',
  text: '#090B10',
  textMuted: '#4A5160',
  textSubtle: '#7A8494',
  ink: '#090B10',
  inkBg: '#090B10',
  inkSoft: '#1A2230',
  onDark: '#FFFFFF',
  emerald: '#16A34A',
  emeraldDark: '#ECFDF3',
  emeraldBorder: '#BBF7D0',
  accent: '#20F2D5',
  cyan: '#107CF4',
  cyanSoft: '#E8F3FF',
  cyanBorder: '#BFDDFF',
  onAccent: '#FFFFFF',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  // Alias legacy
  white: '#090B10',
  black: '#090B10',
  // Alias Wallet
  card: '#FFFFFF',
  cardAlt: '#EEF0F3',
  muted: '#4A5160',
  subtle: '#7A8494',
  green: '#16A34A',
  greenDark: '#052E16',
  lime: '#20F2D5',
  violet: '#090B10',
  violetSoft: '#E8F3FF',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  red: '#B91C1C',
  redSoft: '#FEE2E2',
} as const;

export type ThemeColors = { [K in keyof typeof lightColors]: string };

const darkColors: ThemeColors = {
  bg: '#05070A',
  surface: '#0B0E14',
  surfaceAlt: '#121722',
  border: '#1E2530',
  borderStrong: '#2A3340',
  text: '#F4F6F8',
  textMuted: '#A9B2BF',
  textSubtle: '#7C8796',
  ink: '#F4F6F8',
  inkBg: '#232C3B',
  inkSoft: '#2A3340',
  onDark: '#FFFFFF',
  emerald: '#22C55E',
  emeraldDark: '#0E2A1A',
  emeraldBorder: '#166534',
  accent: '#20F2D5',
  cyan: '#20F2D5',
  cyanSoft: '#072A2E',
  cyanBorder: '#0E5058',
  onAccent: '#FFFFFF',
  danger: '#FCA5A5',
  dangerBg: '#3B1219',
  white: '#F4F6F8',
  black: '#F4F6F8',
  card: '#0B0E14',
  cardAlt: '#121722',
  muted: '#A9B2BF',
  subtle: '#7C8796',
  green: '#22C55E',
  greenDark: '#052E16',
  lime: '#20F2D5',
  violet: '#1A2230',
  violetSoft: '#072A2E',
  amber: '#FCD34D',
  amberSoft: '#3A2A0A',
  red: '#FCA5A5',
  redSoft: '#3B1219',
};

type ColorKey = keyof ThemeColors;

let activeScheme: 'light' | 'dark' = 'light';

export function setActiveScheme(scheme: 'light' | 'dark'): void {
  activeScheme = scheme;
}

export function getActiveScheme(): 'light' | 'dark' {
  return activeScheme;
}

/** Proxy que resuelve el color activo en el momento de lectura. */
export const colors: ThemeColors = new Proxy(lightColors as unknown as ThemeColors, {
  get(_target, prop: string) {
    const palette = activeScheme === 'dark' ? darkColors : lightColors;
    return palette[prop as ColorKey];
  },
});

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

function buildTypography(palette: ThemeColors) {
  return {
    eyebrow: {
      color: palette.textSubtle,
      fontSize: 10,
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: 1.4,
      textTransform: 'uppercase',
    } satisfies TextStyle,
    micro: {
      color: palette.textSubtle,
      fontSize: 8,
      fontWeight: '900',
      letterSpacing: 1.1,
      textTransform: 'uppercase',
    } satisfies TextStyle,
    display: {
      color: palette.text,
      fontSize: 36,
      lineHeight: 38,
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: -1.4,
      textTransform: 'uppercase',
    } satisfies TextStyle,
    sectionTitle: {
      color: palette.text,
      fontSize: 12,
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    } satisfies TextStyle,
    cardTitle: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: -0.5,
    } satisfies TextStyle,
    body: {
      color: palette.textMuted,
      fontSize: 13,
      lineHeight: 19,
    } satisfies TextStyle,
    pillButton: {
      color: palette.onDark,
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 1.8,
      textTransform: 'uppercase',
    } satisfies TextStyle,
  } as const;
}

const lightTypography = buildTypography(lightColors as unknown as ThemeColors);
const darkTypography = buildTypography(darkColors);

export const typography: typeof lightTypography = new Proxy(lightTypography, {
  get(_target, prop: string) {
    const source = activeScheme === 'dark' ? darkTypography : lightTypography;
    return (source as Record<string, unknown>)[prop];
  },
});

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Crea un stylesheet light y otro dark y devuelve un Proxy al activo. */
export function createThemedStyles<T extends NamedStyles<T>>(
  factory: (palette: ThemeColors) => T,
): T {
  // La factory puede leer `typography` (Proxy) además de la paleta recibida;
  // resolvemos cada hoja con el esquema activo para que ambos colores queden
  // congelados correctamente en su stylesheet.
  const previous = activeScheme;
  activeScheme = 'light';
  const light = StyleSheet.create(factory(lightColors as unknown as ThemeColors));
  activeScheme = 'dark';
  const dark = StyleSheet.create(factory(darkColors));
  activeScheme = previous;
  return new Proxy(light, {
    get(_target, prop: string) {
      const sheet = activeScheme === 'dark' ? dark : light;
      return (sheet as Record<string, unknown>)[prop];
    },
  }) as T;
}

const THEME_KEY = 'agora.theme.v1';

interface ThemeContextValue {
  scheme: 'light' | 'dark';
  toggleTheme: () => void;
  setScheme: (scheme: 'light' | 'dark') => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [scheme, setSchemeState] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored === 'dark' || stored === 'light') {
          setActiveScheme(stored);
          setSchemeState(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const setScheme = useCallback((next: 'light' | 'dark') => {
    setActiveScheme(next);
    setSchemeState(next);
    void AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
  }, []);

  const toggleTheme = useCallback(() => {
    setScheme(activeScheme === 'dark' ? 'light' : 'dark');
  }, [setScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ scheme, toggleTheme, setScheme }),
    [scheme, toggleTheme, setScheme],
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return ctx;
}
