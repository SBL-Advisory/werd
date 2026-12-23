// The colours a home screen widget can wear. Cobalt, the default, is the app's
// own palette (src/theme/colors.ts): porcelain and cobalt, with progress in
// turquoise. The other ten belong to the widgets only: each is a two-tone pair,
// and draws its progress in its accent. Green was the app's own before the
// Subha design and is still the colour of the launcher icon.
// __tests__/m10/widget-appearance-test.ts keeps every text pair of every colour
// at 4.5:1 or more, and every progress fill at 3:1 or more.

export const WIDGET_COLORS = [
  'cobalt',
  'green',
  'teal',
  'ocean',
  'indigo',
  'plum',
  'maroon',
  'terracotta',
  'bronze',
  'olive',
  'slate',
] as const;

export type WidgetColor = (typeof WIDGET_COLORS)[number];

export const DEFAULT_WIDGET_COLOR: WidgetColor = 'cobalt';

/** Background transparency in percent: 0 is solid, 100 is clear. */
export const WIDGET_TRANSPARENCY_MAX = 100;
export const WIDGET_TRANSPARENCY_STEP = 5;

/** One mode of a widget colour. All six-digit hex. */
export type WidgetTones = {
  /** The ground of the wide and large widgets. */
  card: string;
  /** The hairline around the card. */
  border: string;
  ink: string;
  muted: string;
  /** The ground of the small widgets, the next-prayer panel and the suggested list. */
  accent: string;
  onAccent: string;
  /** Labels on the accent. */
  onAccentMuted: string;
  /** Behind the countdown and the next prayer's row. */
  soft: string;
  /** A daily list's tile. */
  tile: string;
  /** The fill of a progress bar on the card or on a tile. */
  progress: string;
  /** The fill of a progress bar or ring on the accent. */
  onAccentProgress: string;
};

export type WidgetPalette = { light: WidgetTones; dark: WidgetTones };

type TwoTones = Omit<WidgetTones, 'progress' | 'onAccentProgress'>;

/** A colour of two tones draws its progress in its accent. */
function twoTone(palette: { light: TwoTones; dark: TwoTones }): WidgetPalette {
  const whole = (tones: TwoTones): WidgetTones => ({
    ...tones,
    progress: tones.accent,
    onAccentProgress: tones.onAccent,
  });
  return { light: whole(palette.light), dark: whole(palette.dark) };
}

export const WIDGET_PALETTES: Record<WidgetColor, WidgetPalette> = {
  cobalt: {
    light: {
      card: '#FFFFFF',
      border: '#D3DBE4',
      ink: '#13205A',
      muted: '#525E88',
      accent: '#1C3799',
      onAccent: '#F4F7FB',
      onAccentMuted: '#C5D0F2',
      soft: '#E3E9EF',
      tile: '#E3E9EF',
      progress: '#0E8C86',
      onAccentProgress: '#62DBD2',
    },
    dark: {
      card: '#141F4C',
      border: '#25336C',
      ink: '#EEF2F8',
      muted: '#A6B1D3',
      accent: '#EEF2F8',
      onAccent: '#0C1434',
      onAccentMuted: '#46527E',
      soft: '#1D2B64',
      tile: '#1D2B64',
      progress: '#4FD1C7',
      onAccentProgress: '#0E8C86',
    },
  },
  green: twoTone({
    light: {
      card: '#FCF9F0',
      border: '#DDD5BF',
      ink: '#10261E',
      muted: '#55655C',
      accent: '#0F5B45',
      onAccent: '#F8F4E8',
      onAccentMuted: '#C9D8CC',
      soft: '#DFE9DD',
      tile: '#EBE4D1',
    },
    dark: {
      card: '#123628',
      border: '#24503D',
      ink: '#F1EBDA',
      muted: '#A8B8A8',
      accent: '#F1EAD6',
      onAccent: '#0C2A20',
      onAccentMuted: '#3F5348',
      soft: '#1E4A38',
      tile: '#1B4635',
    },
  }),
  teal: twoTone({
    light: {
      card: '#F4F9F8',
      border: '#CFE0E0',
      ink: '#052023',
      muted: '#4D6163',
      accent: '#0E5A63',
      onAccent: '#F4F9F8',
      onAccentMuted: '#C6D9DA',
      soft: '#D4E3E3',
      tile: '#DDE9E9',
    },
    dark: {
      card: '#0F3338',
      border: '#2F5155',
      ink: '#D9EEEE',
      muted: '#9CB6B7',
      accent: '#D9EEEE',
      onAccent: '#0F3338',
      onAccentMuted: '#426266',
      soft: '#2F5155',
      tile: '#23464A',
    },
  }),
  ocean: twoTone({
    light: {
      card: '#F5F8FC',
      border: '#D2DDEA',
      ink: '#091C30',
      muted: '#505E6D',
      accent: '#1B4F8A',
      onAccent: '#F5F8FC',
      onAccentMuted: '#C9D6E5',
      soft: '#D6E0EC',
      tile: '#DFE7F1',
    },
    dark: {
      card: '#12294A',
      border: '#324866',
      ink: '#DCE8F7',
      muted: '#9FAFC3',
      accent: '#DCE8F7',
      onAccent: '#12294A',
      onAccentMuted: '#445975',
      soft: '#324866',
      tile: '#263C5B',
    },
  }),
  indigo: twoTone({
    light: {
      card: '#F6F6FC',
      border: '#D8D9EB',
      ink: '#151632',
      muted: '#58596F',
      accent: '#3B3F8F',
      onAccent: '#F6F6FC',
      onAccentMuted: '#D1D1E6',
      soft: '#DCDCED',
      tile: '#E3E4F1',
    },
    dark: {
      card: '#1E2050',
      border: '#3D3F6B',
      ink: '#E0E1F7',
      muted: '#A6A7C5',
      accent: '#E0E1F7',
      onAccent: '#1E2050',
      onAccentMuted: '#4E507A',
      soft: '#3D3F6B',
      tile: '#313361',
    },
  }),
  plum: twoTone({
    light: {
      card: '#FAF5FA',
      border: '#E3D5E4',
      ink: '#250F26',
      muted: '#655466',
      accent: '#6A2C6E',
      onAccent: '#FAF5FA',
      onAccentMuted: '#DDCDDE',
      soft: '#E6D9E6',
      tile: '#ECE1EC',
    },
    dark: {
      card: '#3A183D',
      border: '#57385A',
      ink: '#F0DDF1',
      muted: '#B9A2BB',
      accent: '#F0DDF1',
      onAccent: '#3A183D',
      onAccentMuted: '#68496A',
      soft: '#57385A',
      tile: '#4C2C4F',
    },
  }),
  maroon: twoTone({
    light: {
      card: '#FCF5F5',
      border: '#E7D3D6',
      ink: '#2B0B12',
      muted: '#6A5156',
      accent: '#7A1F33',
      onAccent: '#FCF5F5',
      onAccentMuted: '#E2CACE',
      soft: '#EAD7DA',
      tile: '#EFE0E2',
    },
    dark: {
      card: '#42121D',
      border: '#5F323C',
      ink: '#F6DDE1',
      muted: '#C0A0A6',
      accent: '#F6DDE1',
      onAccent: '#42121D',
      onAccentMuted: '#6F454E',
      soft: '#5F323C',
      tile: '#542631',
    },
  }),
  terracotta: twoTone({
    light: {
      card: '#FCF6F1',
      border: '#EBD9D0',
      ink: '#32160B',
      muted: '#6F5950',
      accent: '#8F3F20',
      onAccent: '#FCF6F1',
      onAccentMuted: '#E6D1C7',
      soft: '#EDDCD4',
      tile: '#F1E4DC',
    },
    dark: {
      card: '#4A2212',
      border: '#664131',
      ink: '#F7E1D3',
      muted: '#C3A899',
      accent: '#F7E1D3',
      onAccent: '#4A2212',
      onAccentMuted: '#755242',
      soft: '#664131',
      tile: '#5B3525',
    },
  }),
  bronze: twoTone({
    light: {
      card: '#FBF8EE',
      border: '#E6DECA',
      ink: '#2B1E06',
      muted: '#695F4C',
      accent: '#7A5510',
      onAccent: '#FBF8EE',
      onAccentMuted: '#E1D7C2',
      soft: '#E9E1CF',
      tile: '#EEE8D8',
    },
    dark: {
      card: '#3D2B0A',
      border: '#5A4928',
      ink: '#F3E6C4',
      muted: '#BCAE8C',
      accent: '#F3E6C4',
      onAccent: '#3D2B0A',
      onAccentMuted: '#6A5A38',
      soft: '#5A4928',
      tile: '#4F3E1D',
    },
  }),
  olive: twoTone({
    light: {
      card: '#F9FAEF',
      border: '#DFE1CD',
      ink: '#1E220A',
      muted: '#60634F',
      accent: '#55601C',
      onAccent: '#F9FAEF',
      onAccentMuted: '#D8DBC5',
      soft: '#E2E4D1',
      tile: '#E9EBDA',
    },
    dark: {
      card: '#2B310F',
      border: '#494F2D',
      ink: '#E9EDC9',
      muted: '#B0B591',
      accent: '#E9EDC9',
      onAccent: '#2B310F',
      onAccentMuted: '#5A603E',
      soft: '#494F2D',
      tile: '#3E4422',
    },
  }),
  slate: twoTone({
    light: {
      card: '#F6F7F7',
      border: '#D6D9DA',
      ink: '#101416',
      muted: '#55585A',
      accent: '#2F3A40',
      onAccent: '#F6F7F7',
      onAccentMuted: '#CED1D2',
      soft: '#DADDDD',
      tile: '#E2E4E5',
    },
    dark: {
      card: '#1B2226',
      border: '#3B4245',
      ink: '#E3E8EA',
      muted: '#A7ADAF',
      accent: '#E3E8EA',
      onAccent: '#1B2226',
      onAccentMuted: '#4D5457',
      soft: '#3B4245',
      tile: '#2F363A',
    },
  }),
};

/** What the widgets are told about their look: both modes, so they can follow the phone's theme. */
export type WidgetAppearance = WidgetPalette & {
  /** 0 to 100. */
  transparency: number;
};

export function isWidgetColor(value: unknown): value is WidgetColor {
  return typeof value === 'string' && (WIDGET_COLORS as readonly string[]).includes(value);
}

/** A whole percentage from 0 to 100; anything unreadable is solid. */
export function clampTransparency(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(WIDGET_TRANSPARENCY_MAX, Math.round(value)));
}

/** The look for the saved settings. A colour this version does not know is drawn in the default. */
export function widgetAppearance(color: unknown, transparency: unknown): WidgetAppearance {
  const palette = WIDGET_PALETTES[isWidgetColor(color) ? color : DEFAULT_WIDGET_COLOR];
  return { ...palette, transparency: clampTransparency(transparency) };
}
