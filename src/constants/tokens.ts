import { useColorScheme } from 'react-native';

export const palette = {
  light: {
    bg: '#F4F5F7',
    card: '#FFFFFF',
    cardAlt: '#FBFBFD',
    text: '#0B0B0F',
    textDim: '#6B7280',
    border: '#E6E8EC',
    accent: '#F59E0B',
    accentSoft: '#FEF3C7',
    start: '#16A34A',
    pause: '#D97706',
    stop: '#DC2626',
    track: '#ECEEF2',
    overlay: 'rgba(0,0,0,0.35)',
  },
  dark: {
    bg: '#0B0B0F',
    card: '#16171B',
    cardAlt: '#1B1D22',
    text: '#F5F6F7',
    textDim: '#9CA3AF',
    border: '#26282E',
    accent: '#FBBF24',
    accentSoft: '#3A2E12',
    start: '#22C55E',
    pause: '#F59E0B',
    stop: '#F87171',
    track: '#22242A',
    overlay: 'rgba(0,0,0,0.6)',
  },
} as const;

export type Palette = { [K in keyof typeof palette.light]: string };

export function useColors(): Palette {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export const radius = { sm: 8, md: 14, lg: 22, xl: 28, pill: 999 } as const;

/** 4-pt spacing scale helper. */
export const sp = (n: number) => n * 4;
