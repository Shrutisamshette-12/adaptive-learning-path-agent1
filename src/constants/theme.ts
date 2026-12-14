/**
 * Design System constants for the Adaptive Learning Path Agent app.
 * Provides unified tokens for colors, typography, spacing, border radius, and shadows.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#10203A',
    textSecondary: '#374A66',
    textMuted: '#566A87',
    background: '#F1F7FF', // soft sky white
    backgroundElement: '#E2EDFC',
    backgroundSelected: '#C9F2EC', // fresh teal tint for selected states
    card: '#FFFFFF',
    cardBorder: '#C9D9EE',
    primary: '#0A8F84', // vibrant teal
    primaryDark: '#07756C',
    primaryLight: '#D8F5F1',
    accent: '#7C3AED', // friendly violet
    accentLight: '#EADFFE',
    success: '#15A34A',
    successLight: '#D5F7E1',
    warning: '#E07B00',
    warningLight: '#FFEBC2',
    error: '#DC2626',
    errorLight: '#FEE0E0',
  },
  dark: {
    text: '#F2F7FF',
    textSecondary: '#B6C5DB',
    textMuted: '#8DA2BE',
    background: '#0E1A2B',
    backgroundElement: '#18283E',
    backgroundSelected: '#134E4A',
    card: '#15243A',
    cardBorder: '#2A3F5C',
    primary: '#2DD4BF',
    primaryDark: '#14B8A6',
    primaryLight: '#12403F',
    accent: '#A78BFA',
    accentLight: '#33246B',
    success: '#4ADE80',
    successLight: '#12432A',
    warning: '#FBBF24',
    warningLight: '#4A3208',
    error: '#F87171',
    errorLight: '#4F1A1A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 48,
  seven: 64,
} as const;

export const BorderRadius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  card: 22,
  pill: 9999,
} as const;

export const Typography = {
  hero: {
    fontSize: 38,
    lineHeight: 46,
    fontWeight: '800' as const,
    letterSpacing: -0.6,
  },
  h1: {
    fontSize: 31,
    lineHeight: 38,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '400' as const,
  },
  bodyBold: {
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '600' as const,
  },
  subtext: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  caption: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600' as const,
    letterSpacing: 0.3,
  },
} as const;

export const Shadows = {
  card: Platform.select({
    web: {
      boxShadow: '0 2px 8px rgba(13, 80, 85, 0.08)',
    },
    default: {
      shadowColor: '#0D5055',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 2,
    },
  }) as any,
  primaryBtn: Platform.select({
    web: {
      boxShadow: '0 4px 12px rgba(10, 143, 132, 0.30)',
    },
    default: {
      shadowColor: '#0A8F84',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.30,
      shadowRadius: 8,
      elevation: 3,
    },
  }) as any,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 900;
