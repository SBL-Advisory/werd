import { contentMaxWidth, space } from '@/theme/theme';
import { type } from '@/theme/typography';

export type SourceVariant = 'body' | 'small' | 'label';
type Size = { fontSize: number; lineHeight: number };

// Android 14 and later enlarge small sizes more than large ones, and a line height counts as a
// large size: at twice the system text size letters grew by half and their lines by an eighth, so
// lines ran into each other. These sizes follow the system setting here instead, line and letter
// alike.

/** The evidence, the references, the sources' notes and the verses' labels, at the system's text size. */
export function sourceType(variant: SourceVariant, fontScale: number): Size {
  const { fontSize, lineHeight } = type[variant];
  return { fontSize: fontSize * fontScale, lineHeight: lineHeight * fontScale };
}

/** What a zikr card has on both sides of its text: the list's edge, the border and the padding. */
const CARD_SIDES = 2 * (space.lg + 1 + space.lg);
/** The longest word of the azkar is 5.3 em wide. A wider one would be broken in the middle. */
const LONGEST_WORD = 5.4;

/**
 * The wording at a step of the Azkar text size scale. It grows with the system's text size until
 * the longest word fills the line, a limit that never takes it below the step itself.
 */
export function wordingType(step: number, fontScale: number, windowWidth: number): Size {
  const line = Math.min(windowWidth, contentMaxWidth) - CARD_SIDES;
  const fontSize = Math.min(step * fontScale, Math.max(step, line / LONGEST_WORD));
  return {
    fontSize,
    lineHeight: Math.ceil((fontSize * type.zikr.lineHeight) / type.zikr.fontSize),
  };
}
