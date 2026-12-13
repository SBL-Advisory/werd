import { normalizeArabic } from './normalize';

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

/** True when a bracketed note states how many times to repeat. */
export function isCountNote(note: string): boolean {
  return COUNT_WORD.test(normalizeArabic(note)) || /\d+\s*مر/.test(note);
}

/**
 * Reads the repetition count from a note such as "(three times)" in Arabic.
 * Returns null when the note has no number it can read with certainty.
 */
export function parseCount(note: string): number | null {
  const digits = /(\d+)\s*مر/.exec(
    note.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)),
  );
  if (digits?.[1]) return Number(digits[1]);

  const words = normalizeArabic(note).split(' ');
  const countAt = words.findIndex((w) => /^مر(ه|ات|تين|تان)$/.test(w));
  if (countAt === -1) return null;

  const countWord = words[countAt]!;
  if (countWord === 'مرتين' || countWord === 'مرتان') return 2;

  // Sum the number words directly before the count word: "three and thirty times".
  let total = 0;
  for (let i = countAt - 1; i >= 0; i--) {
    const word = words[i]!.replace(/^و(?=.)/, '');
    const value = NUMBER_WORDS[word] ?? NUMBER_WORDS[words[i]!];
    if (value === undefined) break;
    total += value;
  }
  if (total > 0) return total;
  if (countWord === 'مره' && words[countAt + 1] === 'واحده') return 1;
  return null;
}
