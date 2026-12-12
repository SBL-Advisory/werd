import { normalizeArabic } from './normalize';
import { segmentText, textOf, type Segment } from './segments';
import type { DorarRow } from './sources';

/**
 * - wording: a zikr whose opening words are quoted in its own evidence text
 * - wording-unconfirmed: reads like a zikr, but the evidence does not quote it
 * - descriptive: names what to recite ("the last two verses of...") instead of quoting it
 * - note: a heading or remark such as an introduction or a benefit
 * - explanatory: no title, prose only
 * - out-of-scope: the introductions chapter, and topics listing practices to avoid
 */
export type DorarKind =
  'wording' | 'wording-unconfirmed' | 'descriptive' | 'note' | 'explanatory' | 'out-of-scope';

export type ClassifiedDorarRow = DorarRow & {
  kind: DorarKind;
  /** 1-based order of the row's chapter in the file. */
  chapterOrdinal: number;
  segments: Segment[];
  /** Normalized wording without label, counts and footnotes. Used for matching only. */
  key: string;
};

// First words, after normalizeArabic, that mark a heading or remark rather than a zikr.
const NOTE_WORDS = new Set([
  'تمهيد',
  'فايده',
  'فوايد',
  'الفايده',
  'تنبيه',
  'تنبيهات',
  'مساله',
  'مسايل',
  'ملحوظه',
  'تعريف',
  'حكم',
  'فضل',
  'الادب',
  'اداب',
  'فضايل',
]);

// First words that describe what to recite instead of quoting it.
const DESCRIPTIVE_WORDS = new Set([
  'قراءه',
  'قراءة',
  'سوره',
  'الايه',
  'الايتان',
  'الايات',
  'ايه',
  'التسميه',
  'قول',
  'الدعاء',
  'دعاء',
  'المعوذتان',
  'المعوذات',
]);

const CONFIRM_WORDS = 5;

// The first chapter holds introductions about remembrance and supplication, not azkar.
const OUT_OF_SCOPE_CHAPTERS = new Set([1]);
// Normalized word marking topics that list practices to avoid.
const AVOID_TOPIC_WORD = 'مخالفات';

export function classifyDorar(rows: DorarRow[]): ClassifiedDorarRow[] {
  const chapterOrder = new Map<string, number>();
  return rows.map((row) => {
    if (!chapterOrder.has(row.chapter)) chapterOrder.set(row.chapter, chapterOrder.size + 1);
    return classifyDorarRow(row, chapterOrder.get(row.chapter)!);
  });
}

export function classifyDorarRow(row: DorarRow, chapterOrdinal: number): ClassifiedDorarRow {
  const segments = segmentText(row.title, { footnotes: true, label: true });
  const key = normalizeArabic(textOf(row.title, segments, 'wording'));
  const words = key === '' ? [] : key.split(' ');
  const kind = classify(row, chapterOrdinal, words);
  return { ...row, kind, chapterOrdinal, segments, key };
}

function classify(row: DorarRow, chapterOrdinal: number, words: string[]): DorarKind {
  const place = normalizeArabic(`${row.section} ${row.subsection} ${row.topic}`);
  if (OUT_OF_SCOPE_CHAPTERS.has(chapterOrdinal) || place.split(' ').includes(AVOID_TOPIC_WORD)) {
    return 'out-of-scope';
  }
  if (words.length === 0) return 'explanatory';
  const [first = '', second = ''] = words;
  if (NOTE_WORDS.has(first) || NOTE_WORDS.has(second)) return 'note';

  const opening = words.slice(0, Math.min(CONFIRM_WORDS, words.length)).join(' ');
  const evidence = normalizeArabic(row.text);
  if (opening.length >= 6 && evidence.includes(opening)) return 'wording';
  if (row.title.trim().endsWith(':')) return 'note';
  if (DESCRIPTIVE_WORDS.has(first)) return 'descriptive';
  return 'wording-unconfirmed';
}
