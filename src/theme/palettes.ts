import { WIDGET_PALETTES, type WidgetTones } from '@/features/widgets/domain/appearance';

import { APP_COLORS, knownAppColor, type AppColor } from './app-color';
import { dark, light, type Palette } from './colors';

// The app's palette in each colour. Cobalt is written out in colors.ts. The ten
// others are built from their widget tones, so a colour is the same on the
// widgets and in the app, plus the tones below that only the app needs.
// __tests__/m9/theme-contrast-test.ts holds every one to the same contrast.

export type AppPalette = { light: Palette; dark: Palette };

type AppTones = {
  /** The screen's ground, a step under the cards. */
  lightBg: string;
  darkBg: string;
  /**
   * The live bead, a stronger tone of the colour that stands apart from its ink
   * and its accent: `deep` on pale grounds, `bright` on deep ones. Both reach
   * 4.5:1 on the screen and the cards, so they are also the live text.
   */
  deep: string;
  bright: string;
};

const APP_TONES: Record<Exclude<AppColor, 'cobalt'>, AppTones> = {
  green: { lightBg: '#F3EDDF', darkBg: '#0D261C', deep: '#137256', bright: '#20C192' },
  teal: { lightBg: '#E7F0F0', darkBg: '#0B2427', deep: '#11707B', bright: '#1EBFD2' },
  ocean: { lightBg: '#E9EFF6', darkBg: '#0D1D34', deep: '#2365B1', bright: '#77AAE4' },
  indigo: { lightBg: '#ECECF6', darkBg: '#151638', deep: '#555AB9', bright: '#9B9ED9' },
  plum: { lightBg: '#F2EAF2', darkBg: '#29112B', deep: '#993F9E', bright: '#CE8BD3' },
  maroon: { lightBg: '#F5E9EB', darkBg: '#2E0D14', deep: '#B72E4C', bright: '#DF8397' },
  terracotta: { lightBg: '#F6ECE5', darkBg: '#34180D', deep: '#A74925', bright: '#E29A7E' },
  bronze: { lightBg: '#F4EFE2', darkBg: '#2B1E07', deep: '#875E12', bright: '#E2A636' },
  olive: { lightBg: '#F0F2E3', darkBg: '#1E220B', deep: '#606D20', bright: '#A4BA36' },
  slate: { lightBg: '#EBEDED', darkBg: '#13181B', deep: '#396984', bright: '#6BA7C7' },
};

/** `a` with `amount` (0 to 1) of `b` in it. Both and the result are #RRGGBB. */
export function mix(a: string, b: string, amount: number): string {
  const part = (at: number) => {
    const from = parseInt(a.slice(at, at + 2), 16);
    const to = parseInt(b.slice(at, at + 2), 16);
    return Math.round(from + (to - from) * amount)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${part(1)}${part(3)}${part(5)}`.toUpperCase();
}

function build(
  tones: WidgetTones,
  bg: string,
  live: string,
  liveOnAccent: string,
  danger: string,
): Palette {
  return {
    bg,
    surface: tones.card,
    surface2: tones.tile,
    ink: tones.ink,
    muted: tones.muted,
    accent: tones.accent,
    onAccent: tones.onAccent,
    onAccentMuted: tones.onAccentMuted,
    line: tones.border,
    thread: mix(bg, tones.muted, 0.35),
    bead: live,
    beadSoft: mix(bg, live, 0.5),
    beadOnAccent: liveOnAccent,
    threadOnAccent: mix(tones.accent, tones.onAccent, 0.27),
    liveText: live,
    danger,
  };
}

function appPaletteOf(color: AppColor): AppPalette {
  if (color === 'cobalt') return { light, dark };
  const { lightBg, darkBg, deep, bright } = APP_TONES[color];
  const tones = WIDGET_PALETTES[color];
  return {
    light: build(tones.light, lightBg, deep, bright, light.danger),
    dark: build(tones.dark, darkBg, bright, deep, dark.danger),
  };
}

export const APP_PALETTES = Object.fromEntries(
  APP_COLORS.map((color) => [color, appPaletteOf(color)]),
) as Record<AppColor, AppPalette>;

/** The palette of the saved colour. A colour this version does not know gets the default's. */
export function appPalette(color: unknown): AppPalette {
  return APP_PALETTES[knownAppColor(color)];
}
