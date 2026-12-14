// Green and ivory, two colours only (docs/design/README.md). The modes are
// inverses: ivory with green set into it, and green with ivory set into it.
// __tests__/m9/theme-contrast-test.ts keeps every text pair at 4.5:1 or more.

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  /** The inlaid pieces: the next-prayer card, primary buttons, the selected tab, today. */
  accent: string;
  onAccent: string;
  line: string;
  /** Errors only. */
  danger: string;
};

export const light: Palette = {
  bg: '#F5F0E2',
  surface: '#FCF9F0',
  surface2: '#EBE4D1',
  ink: '#10261E',
  muted: '#55655C',
  accent: '#0F5B45',
  onAccent: '#F8F4E8',
  line: '#DDD5BF',
  danger: '#A3322B',
};

export const dark: Palette = {
  bg: '#0C2A20',
  surface: '#123628',
  surface2: '#1B4635',
  ink: '#F1EBDA',
  muted: '#A8B8A8',
  accent: '#F1EAD6',
  onAccent: '#0C2A20',
  line: '#24503D',
  danger: '#F0A39A',
};
