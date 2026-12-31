import { normalizeArabic, normalizedWords } from './normalize';

// Number words as they appear in count notes, after normalizeArabic.
const NUMBER_WORDS: Record<string, number> = {
  واحده: 1,
  مره: 1,
  مرتين: 2,
  مرتان: 2,
  ثلاث: 3,
  ثلاثا: 3,
  اربع: 4,
  اربعا: 4,
  خمس: 5,
  خمسا: 5,
  ست: 6,
  ستا: 6,
  سبع: 7,
  سبعا: 7,
  ثمان: 8,
  ثماني: 8,
  تسع: 9,
  تسعا: 9,
  عشر: 10,
  عشرا: 10,
  عشرين: 20,
  ثلاثين: 30,
  اربعين: 40,
  ميه: 100, // normalizeArabic turns hamza on ya into ya
  مايه: 100,
};

const COUNT_WORD = /(^|\s)مر(ه|ات|تين|تان)(\s|$)/;

/**
 * The most words a count note can have. A longer bracket that also says how
 * often holds words to recite or a whole description, so it stays wording.
 */
const MAX_COUNT_NOTE_WORDS = 12;

const saysHowOften = (note: string): boolean =>
  COUNT_WORD.test(normalizeArabic(note)) || /\d+\s*مر/.test(note);

const isShort = (note: string): boolean => normalizedWords(note).length <= MAX_COUNT_NOTE_WORDS;

/** True when a bracketed note states how many times to repeat. */
export function isCountNote(note: string): boolean {
  return saysHowOften(note) && isShort(note);
}

/** True for a bracket that says how often but is too long to be a count note. */
export function isLongCountNote(note: string): boolean {
  return saysHowOften(note) && !isShort(note);
}

const westernDigits = (text: string): string =>
  text.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));

/**
 * The number a bracket holds when it holds nothing else, such as "(three)",
 * or null. Such a bracket is not a count note: it lacks the word for "times",
 * so the count it gives is approved by ID (src/content/bracket-counts.ts).
 */
export function bareNumber(note: string): number | null {
  // "(a hundred times)": the word for one time is also a number word.
  if (saysHowOften(note)) return null;
  const digits = /^\(\s*(\d+)\s*\)$/.exec(westernDigits(note));
  if (digits?.[1]) return Number(digits[1]) || null;
  const values = normalizedWords(note).map((w) => numberWord(w));
  if (values.length === 0 || values.some((v) => v === undefined)) return null;
  return values.reduce<number>((sum, v) => sum + v!, 0);
}

/** The value of a number word, with or without a leading "and". */
function numberWord(word: string): number | undefined {
  return NUMBER_WORDS[word.replace(/^و(?=.)/, '')] ?? NUMBER_WORDS[word];
}

/** True for running text that says how often something is said, whatever it speaks of. */
export function mentionsTimes(text: string): boolean {
  return saysHowOften(text);
}

/**
 * Reads the repetition count from a note such as "(three times)" in Arabic.
 * Returns null when the note has no number it can read with certainty.
 */
export function parseCount(note: string): number | null {
  const digits = /(\d+)\s*مر/.exec(westernDigits(note));
  if (digits?.[1]) return Number(digits[1]);

  const words = normalizeArabic(note).split(' ');
  const countAt = words.findIndex((w) => /^مر(ه|ات|تين|تان)$/.test(w));
  if (countAt === -1) return null;

  const countWord = words[countAt]!;
  if (countWord === 'مرتين' || countWord === 'مرتان') return 2;

  // Sum the number words directly before the count word: "three and thirty times".
  let total = 0;
  for (let i = countAt - 1; i >= 0; i--) {
    const value = numberWord(words[i]!);
    if (value === undefined) break;
    total += value;
  }
  if (total > 0) return total;
  if (countWord === 'مره' && words[countAt + 1] === 'واحده') return 1;
  return null;
}
