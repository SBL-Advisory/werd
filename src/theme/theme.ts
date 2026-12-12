import { dark, light, type Palette } from './colors';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 12, md: 16, pill: 22 } as const;
/** Minimum touch target, in density-independent pixels. */
export const touchTarget = 44;

export type ColorScheme = 'light' | 'dark';
export type ThemePreference = 'system' | ColorScheme;

export type Theme = {
  scheme: ColorScheme;
  colors: Palette;
};

export function resolveScheme(
  preference: ThemePreference,
  system: ColorScheme | null | undefined,
): ColorScheme {
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

export function makeTheme(scheme: ColorScheme): Theme {
  return { scheme, colors: scheme === 'dark' ? dark : light };
}
