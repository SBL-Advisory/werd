/**
 * Counts for azkar whose source gives the number in a bracket that is not a
 * count note, by stored ID: a bracket with only a number in it, or a long
 * description that also says how often (see scripts/content/lib/counts.ts).
 *
 * Each number is what the source writes, in the order of its brackets. They
 * are not typed by hand: npm run content:build reads them from the source and
 * fails, printing the right line, when one here differs. The reader's counter
 * asks for their sum, and the brackets stay in the text shown.
 */
export const BRACKET_COUNTS: Record<string, number[]> = {
  // In these three, words without a number follow the bracket.
  'hisn-16-5': [3],
  'hisn-25-1': [3],
  'hisn-25-4': [33],
  // Three phrases with a number each. The reader has one counter, so it counts them all.
  'hisn-28-8': [33, 33, 34],
  'hisn-42-1': [3],
  // Long descriptions that also say how often.
  'hisn-118-1': [3],
  'hisn-129-2': [100],
};
