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

type Variant = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'lineHeight' | 'fontWeight'>;

// Arabic script needs more line height than Latin; these values suit both.
export const type = {
  display: { fontFamily: fonts.heading, fontSize: 36, lineHeight: 52, fontWeight: '700' },
  title: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 40, fontWeight: '600' },
  heading: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 28, fontWeight: '500' },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 24, fontWeight: '400' },
  small: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 20, fontWeight: '400' },
  label: { fontFamily: fonts.ui, fontSize: 12, lineHeight: 18, fontWeight: '400' },
  zikr: { fontFamily: fonts.text, fontSize: 24, lineHeight: 46, fontWeight: '400' },
} satisfies Record<string, Variant>;

export type TypeVariant = keyof typeof type;
