import { Platform, type TextStyle } from 'react-native';

// Android uses the family names declared in app.config.ts; iOS reads them from the files.
export const fonts = {
  /** Interface text. */
  ui: Platform.select({ ios: 'Readex Pro', default: 'ReadexPro' }),
  /** Screen titles, the brand wordmark and the large figures. */
  heading: Platform.select({ ios: 'Reem Kufi', default: 'ReemKufi' }),
  /** Azkar and Quran text. */
  text: 'Amiri',
} as const;

type Variant = Pick<
  TextStyle,
  'fontFamily' | 'fontSize' | 'lineHeight' | 'fontWeight' | 'overflow'
>;

// React Native hides what a text draws outside its lines unless told otherwise. See AppText.
const whole = { overflow: 'visible' } as const;

// Arabic script needs more line height than Latin; these values suit both.
export const type = {
  display: {
    ...whole,
    fontFamily: fonts.heading,
    fontSize: 36,
    lineHeight: 52,
    fontWeight: '700',
  },
  title: {
    ...whole,
    fontFamily: fonts.heading,
    fontSize: 26,
    lineHeight: 40,
    fontWeight: '600',
  },
  heading: { ...whole, fontFamily: fonts.ui, fontSize: 17, lineHeight: 28, fontWeight: '500' },
  body: { ...whole, fontFamily: fonts.ui, fontSize: 15, lineHeight: 24, fontWeight: '400' },
  small: { ...whole, fontFamily: fonts.ui, fontSize: 13, lineHeight: 20, fontWeight: '400' },
  label: { ...whole, fontFamily: fonts.ui, fontSize: 12, lineHeight: 18, fontWeight: '400' },
  zikr: { ...whole, fontFamily: fonts.text, fontSize: 24, lineHeight: 46, fontWeight: '400' },
} satisfies Record<string, Variant>;

export type TypeVariant = keyof typeof type;

/**
 * How far ink reaches out of a line box, in em: measured on every word of the azkar bundle and
 * every interface string. Azkar text carries stacked vowel marks, so it reaches further.
 */
const INK = {
  text: { vertical: 0.65, horizontal: 0.2 },
  ui: { vertical: 0.45, horizontal: 0.2 },
} as const;

const SIDES = [
  ['Top', 'Vertical'],
  ['Bottom', 'Vertical'],
  ['Start', 'Horizontal'],
  ['End', 'Horizontal'],
] as const;

/**
 * Padding that makes a text's view large enough for its ink, taken back by an equal negative
 * margin, so nothing around it moves. Added to the padding, margin and widths the style already has:
 * a width counts the padding, so without this a minimum width would be reached too early.
 */
export function inkRoom(style: TextStyle, fontScale: number): TextStyle {
  const em = (style.fontSize ?? type.body.fontSize) * fontScale;
  const ink = style.fontFamily === fonts.text ? INK.text : INK.ui;
  const own = (kind: 'padding' | 'margin', side: string, axis: string) => {
    const set = style as Record<string, unknown>;
    const value = set[kind + side] ?? set[kind + axis] ?? set[kind];
    return typeof value === 'number' ? value : 0;
  };
  const room: Record<string, number> = {};
  for (const [side, axis] of SIDES) {
    // Whole points: they are whole pixels on every iPhone.
    const extra = Math.ceil(em * (axis === 'Vertical' ? ink.vertical : ink.horizontal));
    room[`padding${side}`] = own('padding', side, axis) + extra;
    room[`margin${side}`] = own('margin', side, axis) - extra;
  }
  const sides = 2 * Math.ceil(em * ink.horizontal);
  for (const limit of ['width', 'minWidth', 'maxWidth'] as const) {
    const set = style[limit];
    if (typeof set === 'number') room[limit] = set + sides;
  }
  return room;
}
