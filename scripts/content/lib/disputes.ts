import type { ClassifiedDorarRow } from './classify';
import { normalizeArabic, normalizedWords } from './normalize';
import { diceOf, profile } from './similarity';
import type { DorarRow, HisnRow } from './sources';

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

/** The same in the English references of Hisn. */
const WEAK_ENGLISH = /\bweak\b|\bda['\u2018\u2019`]?if\b/i;

/**
 * A zikr that a row names as weak. The row is Dorar's, or the zikr's own row
 * (dorarRow is then the same ID as itemId).
 */
export type DisputeProposal = { itemId: string; dorarRow: string };
export type Quotable = { id: string; key: string };

// Short phrases recur everywhere, so only longer azkar can be matched to a grading note.
export const MIN_WORDS = 8;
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

const isWeak = (sourceText: string): boolean => hasMarker(normalizeArabic(sourceText));

/** Long enough to be looked for in the grading notes. */
export const canBeChecked = (key: string): boolean => key.split(' ').length >= MIN_WORDS;

/**
 * Azkar whose own row holds a weakness phrase. It may be about another
 * narration named beside the zikr, so each one is a question for review.
 */
export function proposeOwnRow(dorar: DorarRow[], hisn: HisnRow[]): DisputeProposal[] {
  return [
    ...dorar.filter((r) => isWeak(`${r.text} ${r.references}`)),
    ...hisn.filter((r) => isWeak(r.reference) || WEAK_ENGLISH.test(r.reference)),
  ].map((r) => ({ itemId: r.id, dorarRow: r.id }));
}

/**
 * Proposes a dispute where a Dorar row grades a narration weak and quotes a
 * zikr's wording in its title or text. A zikr's own row is left to proposeOwnRow.
 */
export function proposeDisputes(rows: ClassifiedDorarRow[], items: Quotable[]): DisputeProposal[] {
  const proposals: DisputeProposal[] = [];
  const candidates = items.filter((i) => canBeChecked(i.key));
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

/** True when a reference names al-Bukhari or Muslim. Which of their books it means is for the reader to see. */
export function namesBukhariOrMuslim(reference: string): boolean {
  return (
    /(^| )[وبل]?(البخاري|مسلم)( |$)/.test(normalizeArabic(reference)) ||
    /\b(bukhari|muslim)\b/i.test(reference)
  );
}

/** A stretch of a Dorar row's text with the footnotes that close it. */
export type Passage = {
  text: string;
  footnotes: string[];
  /** Holds a weakness phrase, in its text or its footnotes. */
  weak: boolean;
};

/** Splits a Dorar row's text at its footnote markers and puts each footnote with the text before it. */
export function passagesOf(row: Pick<DorarRow, 'text' | 'references'>): Passage[] {
  const footnotes = new Map(
    row.references
      .split(/(?=\[\d+\])/)
      .map((note) => [/^\[(\d+)\]/.exec(note)?.[1] ?? '', note.trim()] as const),
  );
  const passages: Passage[] = [];
  const add = (text: string, marker?: string) => {
    const note = marker === undefined ? undefined : (footnotes.get(marker) ?? `[${marker}]`);
    const previous = passages.at(-1);
    if (normalizeArabic(text) === '') {
      // Markers side by side close the same text.
      if (note && previous) previous.footnotes.push(note);
      else if (note) passages.push({ text, footnotes: [note], weak: false });
      return;
    }
    // A passage that opens with the phrase speaks of the one before it.
    if (previous && WEAK_MARKERS.some((m) => `${normalizeArabic(text)} `.startsWith(`${m} `))) {
      previous.weak = true;
    }
    passages.push({ text: text.trim(), footnotes: note ? [note] : [], weak: false });
  };
  let at = 0;
  for (const m of row.text.matchAll(/\[(\d+)\]/g)) {
    add(row.text.slice(at, m.index), m[1]);
    at = m.index + m[0].length;
  }
  add(row.text.slice(at));
  return passages.map((p) => ({
    ...p,
    weak: p.weak || isWeak([p.text, ...p.footnotes].join(' ')),
  }));
}

/** The passages that quote the zikr, by index. Empty when only the row's title does. */
export function quotingPassages(passages: Passage[], key: string): number[] {
  const words = passages.flatMap((p, i) => normalizedWords(p.text).map((word) => ({ word, i })));
  const size = key.split(' ').length;
  const target = profile(key);
  // Neighbouring windows read almost the same, so of each run only the closest counts.
  const best: { start: number; dice: number }[] = [];
  let lastHit = -2;
  for (let start = 0; start + size <= words.length; start++) {
    const window = words.slice(start, start + size).map((w) => w.word);
    const dice = diceOf(target, profile(window.join(' ')));
    if (dice < QUOTE_DICE) continue;
    const hit = { start, dice };
    if (start !== lastHit + 1) best.push(hit);
    else if (dice > best.at(-1)!.dice) best[best.length - 1] = hit;
    lastHit = start;
  }
  const quoting = new Set<number>();
  for (const { start } of best) {
    const inWindow = words.slice(start, start + size).map((w) => w.i);
    for (const i of new Set(inWindow)) {
      const shared = inWindow.filter((x) => x === i).length;
      const length = words.filter((w) => w.i === i).length;
      // A word or two over the edge of the next passage is not a quotation from it.
      if (shared * 2 >= size || shared * 2 >= length) quoting.add(i);
    }
  }
  return [...quoting].sort((a, b) => a - b);
}

/**
 * True when the weakness phrase stands beside a passage that quotes the zikr,
 * false when it stands beside other passages only, null when the zikr is
 * quoted in the row's title alone, so its place says nothing.
 */
export function phraseIsBesideQuote(
  row: Pick<DorarRow, 'text' | 'references'>,
  key: string,
): boolean | null {
  const passages = passagesOf(row);
  const quoting = quotingPassages(passages, key);
  if (quoting.length === 0) return null;
  return quoting.some((i) => passages[i]!.weak);
}
