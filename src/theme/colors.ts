// Cobalt, the default colour, and the tokens every colour has (palettes.ts builds
// the others). Subha: porcelain, cobalt and turquoise (docs/design/README.md). The modes are
// inverses: porcelain with cobalt set into it, and deep cobalt with porcelain
// set into it. Turquoise marks what is live: now, the next prayer, what is counted.
// __tests__/m9/theme-contrast-test.ts keeps every text pair at 4.5:1 or more
// and every live bead at 3:1 or more.

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  /** The inlaid pieces: the next-prayer card, primary buttons, the selected tab, today. */
  accent: string;
  onAccent: string;
  /** Quieter text on the accent: labels and hints. */
  onAccentMuted: string;
  line: string;
  /** The thread the beads sit on, and the beads at rest. Decoration, never text. */
  thread: string;
  /** The live bead: now, the next prayer, what is counted or chosen. Never text. */
  bead: string;
  /** A bead on the way from now to the next prayer. Decoration, never text. */
  beadSoft: string;
  /** The live bead when it sits on the accent. Never text. */
  beadOnAccent: string;
  /** The thread and the beads at rest when they sit on the accent. Decoration, never text. */
  threadOnAccent: string;
  /** The live colour as text: turquoise in Cobalt. */
  liveText: string;
  /** Errors only. */
  danger: string;
};

export const light: Palette = {
  bg: '#F1F4F7',
  surface: '#FFFFFF',
  surface2: '#E3E9EF',
  ink: '#13205A',
  muted: '#525E88',
  accent: '#1C3799',
  onAccent: '#F4F7FB',
  onAccentMuted: '#C5D0F2',
  line: '#D3DBE4',
  thread: '#B4C0CF',
  bead: '#0E8C86',
  beadSoft: '#7CCBC6',
  beadOnAccent: '#62DBD2',
  threadOnAccent: '#586DB4',
  liveText: '#0A6B66',
  danger: '#A3322B',
};

export const dark: Palette = {
  bg: '#0C1434',
  surface: '#141F4C',
  surface2: '#1D2B64',
  ink: '#EEF2F8',
  muted: '#A6B1D3',
  accent: '#EEF2F8',
  onAccent: '#0C1434',
  onAccentMuted: '#46527E',
  line: '#25336C',
  thread: '#34437F',
  bead: '#4FD1C7',
  beadSoft: '#2B8089',
  beadOnAccent: '#0E8C86',
  threadOnAccent: '#C1C6D1',
  liveText: '#6FE0D7',
  danger: '#F0A39A',
};
