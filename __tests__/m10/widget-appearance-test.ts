import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  clampTransparency,
  DEFAULT_WIDGET_COLOR,
  isWidgetColor,
  WIDGET_COLORS,
  WIDGET_PALETTES,
  WIDGET_TRANSPARENCY_MAX,
  WIDGET_TRANSPARENCY_STEP,
  widgetAppearance,
  type WidgetTones,
} from '@/features/widgets/domain/appearance';
import { DEFAULT_SETTINGS } from '@/state/settings-types';
import { dark, light } from '@/theme/colors';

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

type Tone = keyof WidgetTones;

/** Every text colour with each ground the widgets write it on, at full opacity. */
const TEXT_PAIRS: [Tone, Tone][] = [
  ['ink', 'card'],
  ['muted', 'card'],
  ['accent', 'card'],
  ['ink', 'tile'],
  ['accent', 'tile'],
  ['accent', 'soft'],
  ['onAccent', 'accent'],
  ['onAccentMuted', 'accent'],
];

const MODES = WIDGET_COLORS.flatMap((color) => [
  [color, 'light', WIDGET_PALETTES[color].light] as const,
  [color, 'dark', WIDGET_PALETTES[color].dark] as const,
]);

describe('widget colours', () => {
  it('offers ten, green first and by default', () => {
    expect(WIDGET_COLORS).toHaveLength(10);
    expect(new Set(WIDGET_COLORS).size).toBe(10);
    expect(WIDGET_COLORS[0]).toBe('green');
    expect(DEFAULT_WIDGET_COLOR).toBe('green');
    expect(DEFAULT_SETTINGS.widgetColor).toBe('green');
    expect(DEFAULT_SETTINGS.widgetTransparency).toBe(0);
  });

  it('keeps the native copies of green the same as the palette', () => {
    // Green is also written in Kotlin (a widget with no snapshot, or an older
    // app's) and in the resources (the previews). Nothing else ties them.
    const android = join(__dirname, '../../modules/werd-widgets/android/src/main');
    const read = (path: string) => readFileSync(join(android, path), 'utf8');
    const names: [keyof WidgetTones, string][] = [
      ['card', 'card'],
      ['border', 'border'],
      ['ink', 'ink'],
      ['muted', 'muted'],
      ['accent', 'accent'],
      ['onAccent', 'on_accent'],
      ['onAccentMuted', 'on_accent_muted'],
      ['soft', 'soft'],
      ['tile', 'tile'],
    ];
    const kotlin = read('java/com/sbladvisory/werd/widgets/Appearance.kt');
    for (const [mode, folder] of [
      ['light', 'values'],
      ['dark', 'values-night'],
    ] as const) {
      const tones = WIDGET_PALETTES.green[mode];
      const xml = read(`res/${folder}/colors.xml`);
      const block = new RegExp(`${mode} =\\s*tones\\(([^)]*)\\)`).exec(kotlin)?.[1] ?? '';
      for (const [tone, resource] of names) {
        expect(new RegExp(`name="werd_${resource}">(#[0-9A-Fa-f]{6})<`).exec(xml)?.[1]).toBe(
          tones[tone],
        );
        expect(new RegExp(`\\b${tone} = "(#[0-9A-Fa-f]{6})"`).exec(block)?.[1]).toBe(tones[tone]);
      }
    }
  });

  it('keeps green the same as the app', () => {
    for (const [tones, app] of [
      [WIDGET_PALETTES.green.light, light],
      [WIDGET_PALETTES.green.dark, dark],
    ] as const) {
      expect(tones.card).toBe(app.surface);
      expect(tones.border).toBe(app.line);
      expect(tones.ink).toBe(app.ink);
      expect(tones.muted).toBe(app.muted);
      expect(tones.accent).toBe(app.accent);
      expect(tones.onAccent).toBe(app.onAccent);
      expect(tones.tile).toBe(app.surface2);
    }
  });

  describe.each(MODES)('%s, %s', (_color, _mode, tones) => {
    it.each(TEXT_PAIRS)('keeps %s on %s at 4.5:1 or more', (text, ground) => {
      expect(contrast(tones[text], tones[ground])).toBeGreaterThanOrEqual(4.5);
    });

    it('uses six-digit hex colours, which is all the widgets read', () => {
      for (const value of Object.values(tones)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
    });
  });

  it('gives each colour its own accents', () => {
    expect(new Set(WIDGET_COLORS.map((c) => WIDGET_PALETTES[c].light.accent)).size).toBe(10);
    expect(new Set(WIDGET_COLORS.map((c) => WIDGET_PALETTES[c].dark.accent)).size).toBe(10);
  });
});

describe('widget appearance', () => {
  it('carries both modes of the chosen colour and the transparency', () => {
    expect(widgetAppearance('bronze', 35)).toEqual({ ...WIDGET_PALETTES.bronze, transparency: 35 });
  });

  it('draws a colour it does not know in green', () => {
    expect(isWidgetColor('slate')).toBe(true);
    expect(isWidgetColor('gold')).toBe(false);
    expect(isWidgetColor(3)).toBe(false);
    expect(widgetAppearance('gold', 0)).toEqual({ ...WIDGET_PALETTES.green, transparency: 0 });
    expect(widgetAppearance(undefined, 0).light).toBe(WIDGET_PALETTES.green.light);
  });

  it('keeps the transparency a whole percentage from 0 to 100', () => {
    expect(clampTransparency(40)).toBe(40);
    expect(clampTransparency(-5)).toBe(0);
    expect(clampTransparency(140)).toBe(100);
    expect(clampTransparency(12.6)).toBe(13);
    expect(clampTransparency('50')).toBe(0);
    expect(clampTransparency(Number.NaN)).toBe(0);
    expect(WIDGET_TRANSPARENCY_MAX % WIDGET_TRANSPARENCY_STEP).toBe(0);
  });
});
