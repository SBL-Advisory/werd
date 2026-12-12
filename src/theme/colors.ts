// Design direction A (Rosette). See docs/design/README.md.

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  accent: string;
  onAccent: string;
  gold: string;
  line: string;
  danger: string;
};

export const light: Palette = {
  bg: '#F2F5F1',
  surface: '#FFFFFF',
  surface2: '#E6EEE8',
  ink: '#0E2A22',
  muted: '#4F6159',
  accent: '#0F5B45',
  onAccent: '#FFFFFF',
  gold: '#A9823A',
  line: '#D5DED8',
  danger: '#A3322B',
};

export const dark: Palette = {
  bg: '#0A1C16',
  surface: '#11281F',
  surface2: '#1A3A2D',
  ink: '#E8F1EC',
  muted: '#9DB3A8',
  accent: '#4DB38A',
  onAccent: '#06140F',
  gold: '#D2B06A',
  line: '#23412F',
  danger: '#E58A80',
};
