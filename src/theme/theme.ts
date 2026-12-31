import type { AppColor } from './app-color';
import type { Palette } from './colors';
import { appPalette } from './palettes';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 12, md: 20, lg: 26, pill: 24 } as const;
/** Minimum touch target, in density-independent pixels: Android's 48 dp, which also clears iOS's 44 pt. */
export const touchTarget = 48;
/**
 * The widest the content gets, in density-independent pixels. Phones are
 * narrower, so it only shows on tablets, where rows across the whole screen
 * are hard to read.
 */
export const contentMaxWidth = 680;
/** A centred column no wider than contentMaxWidth. */
export const contentColumn = {
  width: '100%',
  maxWidth: contentMaxWidth,
  alignSelf: 'center',
} as const;

export type ColorScheme = 'light' | 'dark';
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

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

export function makeTheme(scheme: ColorScheme, color: AppColor): Theme {
  return { scheme, colors: appPalette(color)[scheme] };
}
