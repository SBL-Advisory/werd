import { APP_COLORS } from '@/theme/app-color';
import { dark, light, type Palette } from '@/theme/colors';
import { APP_PALETTES, appPalette } from '@/theme/palettes';

/** One sRGB channel of a #RRGGBB colour, linearised as WCAG 2 defines. */
function channel(hex: string, at: number): number {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Token = keyof Palette;

/** Every text colour with each ground it is written on. */
const TEXT_PAIRS: [Token, Token][] = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink', 'surface2'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['muted', 'surface2'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent', 'surface2'],
  ['liveText', 'bg'],
  ['liveText', 'surface'],
  ['liveText', 'surface2'],
  ['onAccent', 'accent'],
  ['onAccentMuted', 'accent'],
  ['danger', 'bg'],
  ['danger', 'surface'],
];

/**
 * The beads and marks that carry meaning, with each ground they are drawn on:
 * the live bead, the same bead on the accent, and the mark drawn inside the
 * live bead in the ground colour. Beads drawn in ink or muted are covered by
 * the text pairs above.
 *
 * A counted bead beside a bead at rest is not held to a ratio: a row of beads
 * is decoration, and the count is always written next to it.
 */
const GRAPHIC_PAIRS: [Token, Token][] = [
  ['bead', 'bg'],
  ['bead', 'surface'],
  ['bead', 'surface2'],
  ['beadOnAccent', 'accent'],
  ['bg', 'bead'],
  // The edge of a colour swatch on its card.
  ['muted', 'surface'],
];

/** Android multiplies the colour of a switch's thumb into its picture, which is not quite white. */
const THUMB_PICTURE = 0xfa / 0xff;
const thumb = (hex: string) =>
  `#${[1, 3, 5]
    .map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * THUMB_PICTURE))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;

describe('the palette of a colour', () => {
  it('is the Subha palette in Cobalt', () => {
    expect(APP_PALETTES.cobalt).toEqual({ light, dark });
  });

  it('is the default one for a colour this version does not know', () => {
    expect(appPalette('gold')).toBe(APP_PALETTES.cobalt);
    expect(appPalette(undefined)).toBe(APP_PALETTES.cobalt);
  });
});

const MODES = APP_COLORS.flatMap((color) => [
  [color, 'light', APP_PALETTES[color].light] as const,
  [color, 'dark', APP_PALETTES[color].dark] as const,
]);

describe.each(MODES)('the %s palette, %s', (_color, _mode, palette) => {
  it('keeps the live bead apart from the ink and the accent', () => {
    // 1.15:1 is a visible step; the ink and the accent themselves may be the same.
    expect(contrast(palette.bead, palette.ink)).toBeGreaterThanOrEqual(1.15);
    expect(contrast(palette.bead, palette.accent)).toBeGreaterThanOrEqual(1.15);
  });

  it.each(TEXT_PAIRS)('keeps %s on %s at 4.5:1 or more', (text, ground) => {
    expect(contrast(palette[text], palette[ground])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHIC_PAIRS)('keeps %s on %s at 3:1 or more', (mark, ground) => {
    expect(contrast(palette[mark], palette[ground])).toBeGreaterThanOrEqual(3);
  });

  it('keeps the thumb of a switch apart from its track and card at 3:1 or more', () => {
    for (const off of [palette.muted, thumb(palette.muted)]) {
      expect(contrast(off, palette.line)).toBeGreaterThanOrEqual(3);
      expect(contrast(off, palette.surface)).toBeGreaterThanOrEqual(3);
    }
    for (const on of [palette.surface, thumb(palette.surface)]) {
      expect(contrast(on, palette.accent)).toBeGreaterThanOrEqual(3);
    }
  });

  it('uses six-digit hex colours', () => {
    for (const value of Object.values(palette)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
  });
});
