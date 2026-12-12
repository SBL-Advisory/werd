import type { ClassifiedDorarRow } from './classify';
import { normalizeArabic } from './normalize';
import { diceOf, profile } from './similarity';

// Phrases, after normalizeArabic, with which Dorar names a narration weak or not authentic.
const WEAK_MARKERS = [
  'لا يصح',
  'لم يصح',
  'لا يثبت',
  'لم يثبت',
  'ليس بصحيح',
  'غير صحيح',
  'ضعيف',
  'ضعيفه',
  'ضعفه',
  'منكر',
  'موضوع',
];

export type DisputeProposal = { itemId: string; dorarRow: string };
export type Quotable = { id: string; key: string };

// Short phrases recur everywhere, so only longer azkar can be matched to a grading note.
const MIN_WORDS = 8;
const QUOTE_DICE = 0.85;
const PREFILTER_SHARE = 0.7;

/** True when some window of the text's words reads closely like the item. */
export function quotes(textWords: string[], textWordSet: Set<string>, key: string): boolean {
  const words = key.split(' ');
  const present = words.filter((w) => textWordSet.has(w)).length;
  if (present / words.length < PREFILTER_SHARE) return false;
  const target = profile(key);
  const joined = textWords.join(' ');
  if (joined.includes(key)) return true;
  for (let i = 0; i + words.length <= textWords.length; i++) {
    const window = textWords.slice(i, i + words.length).join(' ');
    if (diceOf(target, profile(window)) >= QUOTE_DICE) return true;
  }
  return false;
}

function hasMarker(text: string): boolean {
  const padded = ` ${text} `;
  return WEAK_MARKERS.some((m) => padded.includes(` ${m} `));
}

/**
 * Proposes a dispute where a Dorar row grades a narration weak and quotes a
 * zikr's wording in its title or text. The zikr's own row is never its accuser.
 */
export function proposeDisputes(rows: ClassifiedDorarRow[], items: Quotable[]): DisputeProposal[] {
  const proposals: DisputeProposal[] = [];
  const candidates = items.filter((i) => i.key.split(' ').length >= MIN_WORDS);
  for (const row of rows) {
    if (row.kind === 'out-of-scope') continue;
    const grading = normalizeArabic(`${row.text} ${row.references}`);
    if (!hasMarker(grading)) continue;
    const quotedWords = normalizeArabic(`${row.title} ${row.text}`).split(' ');
    const wordSet = new Set(quotedWords);
    for (const item of candidates) {
      if (item.id === row.id) continue;
      if (quotes(quotedWords, wordSet, item.key)) {
        proposals.push({ itemId: item.id, dorarRow: row.id });
      }
    }
  }
  return proposals;
}
