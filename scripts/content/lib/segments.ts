import { bareNumber, isCountNote, isLongCountNote, parseCount } from './counts';

/**
 * Character ranges over a source string. Ranges never change the text: joined in
 * order they rebuild the original exactly.
 * - label: Dorar's item number prefix such as "3- "
 * - wording: the words to recite, shown as is
 * - count: a bracketed note on how many times to say it
 * - footnote: Dorar's footnote marker such as "[34]"
 */
export type SegmentKind = 'label' | 'wording' | 'count' | 'footnote';
export type Segment = { kind: SegmentKind; start: number; end: number };

const LABEL = /^\s*\d+\s*-\s*/;
const SINGLE_PARENS = /(?<!\()\([^()]*\)(?!\))/g;
const FOOTNOTE = /\s?\[\d+\]/g;

export function segmentText(
  text: string,
  options: { footnotes: boolean; label: boolean },
): Segment[] {
  const marks: Segment[] = [];
  if (options.label) {
    const label = LABEL.exec(text);
    if (label && label[0].length > 0) marks.push({ kind: 'label', start: 0, end: label[0].length });
  }
  for (const m of text.matchAll(SINGLE_PARENS)) {
    if (isCountNote(m[0]))
      marks.push({ kind: 'count', start: m.index, end: m.index + m[0].length });
  }
  if (options.footnotes) {
    for (const m of text.matchAll(FOOTNOTE)) {
      marks.push({ kind: 'footnote', start: m.index, end: m.index + m[0].length });
    }
  }
  marks.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.start < at) continue; // overlapping marks: keep the first
    if (mark.start > at) segments.push({ kind: 'wording', start: at, end: mark.start });
    segments.push(mark);
    at = mark.end;
  }
  if (at < text.length) segments.push({ kind: 'wording', start: at, end: text.length });
  return segments;
}

/** A bracket that gives a count but is not marked as a count note, so the reader shows it as wording. */
export type UnmarkedCount = {
  note: string;
  /** bare: only a number. long: a count note too long to be one. */
  kind: 'bare' | 'long';
  count: number | null;
};

export function unmarkedCounts(text: string): UnmarkedCount[] {
  return [...text.matchAll(SINGLE_PARENS)].flatMap(([note]): UnmarkedCount[] => {
    if (isLongCountNote(note)) return [{ note, kind: 'long', count: parseCount(note) }];
    const count = bareNumber(note);
    return count === null ? [] : [{ note, kind: 'bare', count }];
  });
}

/** Throws unless the segments cover the text exactly, in order, without gaps. */
export function assertSegmentsRejoin(text: string, segments: Segment[]): void {
  let at = 0;
  for (const s of segments) {
    if (s.start !== at || s.end <= s.start) throw new Error(`Segment gap or overlap at ${at}`);
    at = s.end;
  }
  if (at !== text.length) throw new Error(`Segments end at ${at}, text length is ${text.length}`);
  const rejoined = segments.map((s) => text.slice(s.start, s.end)).join('');
  if (rejoined !== text) throw new Error('Segments do not rejoin to the original text');
}

export function textOf(text: string, segments: Segment[], kind: SegmentKind): string {
  return segments
    .filter((s) => s.kind === kind)
    .map((s) => text.slice(s.start, s.end))
    .join('');
}
