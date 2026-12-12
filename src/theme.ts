import { useColorScheme } from 'react-native';

const light = {
  background: '#F7F5F0',
  surface: '#FFFFFF',
  text: '#1F2A2E',
  textSecondary: '#5A666B',
  border: '#D9D5CC',
  primary: '#2F6F6A',
  onPrimary: '#FFFFFF',
  primarySoft: '#E1EEEC',
  danger: '#B3261E',
};

const dark: typeof light = {
  background: '#121616',
  surface: '#1C2222',
  text: '#ECEFEE',
  textSecondary: '#A7B1B0',
  border: '#334040',
  primary: '#7CC4BC',
  onPrimary: '#0E2422',
  primarySoft: '#21403D',
  danger: '#F2B8B5',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = 12;
