// Finds text of the private Azkar sources in files that are about to be public.
// It reports where, never what: a CI log is as public as the repo.
import { createHash } from 'node:crypto';

const FORBIDDEN_NAMES = [
  { pattern: /\.(csv|tsv|xlsx?)$/i, reason: 'spreadsheet or CSV source file' },
  { pattern: /^content-source\//, reason: 'private content checkout' },
  { pattern: /^src\/content\/generated\//, reason: 'generated content bundle' },
  { pattern: /^\.content-cache\//, reason: 'content pipeline cache' },
  { pattern: /(^|\/)azkar-bundle[^/]*\.json$/i, reason: 'generated content bundle' },
  { pattern: /(^|\/)review-report[^/]*$/i, reason: 'review report, which quotes the sources' },
];

/** Why a file may not be committed whatever it holds, or null. */
export function forbiddenName(file: string): string | null {
  return FORBIDDEN_NAMES.find(({ pattern }) => pattern.test(file))?.reason ?? null;
}

/**
 * A Tanzil file, the only religious text this repo may hold: one that
 * content-public/quran/SHA256SUMS lists, in that folder and byte for byte.
 */
export const isPublicText = (file: string, content: Buffer, sums: ReadonlyMap<string, string>) =>
  file.startsWith(QURAN_FOLDER) && sums.get(file.slice(QURAN_FOLDER.length)) === sha256(content);

const QURAN_FOLDER = 'content-public/quran/';

/** The text of a file, or null when it is binary. Windows programs may write UTF-16. */
export function textOfFile(content: Buffer): string | null {
  if (content[0] === 0xff && content[1] === 0xfe)
    return new TextDecoder('utf-16le').decode(content);
  if (content[0] === 0xfe && content[1] === 0xff)
    return new TextDecoder('utf-16be').decode(content);
  return content.includes(0) ? null : content.toString('utf8');
}

const VOWEL_MARKS = /[\u064B-\u0652\u0670]/g;
const ARABIC_LETTERS = /[\u0621-\u063A\u0641-\u064A\u0671]/g;
/** Arabic with the spaces and punctuation inside it, up to the first Latin letter, digit or quote. */
const ARABIC_RUN = /[\u0600-\u06FF][\u0600-\u06FF\s.,:;!?()[\]{}«»*-]*/g;
const QUOTED = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g;

/**
 * Interface text carries a mark here and there, and a city name up to 10 of
 * them. Nearly every zikr carries more, on a good part of its letters.
 */
const MIN_MARKS = 12;
const MIN_MARKS_PER_LETTER = 0.1;

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

function isVowelled(run: string): boolean {
  const marks = count(run, VOWEL_MARKS);
  return marks >= MIN_MARKS && marks >= count(run, ARABIC_LETTERS) * MIN_MARKS_PER_LETTER;
}

/** What is known of the private sources: enough to recognize them, in no readable form. */
export type KnownSources = {
  /** SHA-256 of whole Arabic texts, from src/content/annotations.json. */
  hashes: ReadonlySet<string>;
  /** Runs of `PHRASE_WORDS` words in any language, from a bundle built on this computer. */
  phrases: ReadonlySet<string>;
};

/** No six words in a row of the sources occur in this repo by chance. */
const PHRASE_WORDS = 6;

/** Every run of `PHRASE_WORDS` words, without vowel marks, case or punctuation, and where it starts. */
function phrasesOf(text: string): { phrase: string; index: number }[] {
  // Line breaks written as \n are blanked at the same length, so places still hold.
  const plain = text.replace(/\\[nrt]/g, '  ');
  const words = [...plain.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}\u0640]*/gu)].map((m) => ({
    word: m[0].replace(/[\p{M}\u0640]/gu, '').toLowerCase(),
    index: m.index,
  }));
  return words.slice(PHRASE_WORDS - 1).map((_, i) => ({
    phrase: words
      .slice(i, i + PHRASE_WORDS)
      .map((w) => w.word)
      .join(' '),
    index: words[i]?.index ?? 0,
  }));
}

/** The phrases of every string in a bundle. */
export function bundlePhrases(value: unknown, into = new Set<string>()): Set<string> {
  if (typeof value === 'string') for (const { phrase } of phrasesOf(value)) into.add(phrase);
  else if (typeof value === 'object' && value !== null)
    for (const child of Object.values(value)) bundlePhrases(child, into);
  return into;
}

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

function unquoted(quoted: string): string {
  if (!quoted.startsWith('"')) return quoted.slice(1, -1);
  try {
    return JSON.parse(quoted) as string;
  } catch {
    return quoted.slice(1, -1);
  }
}

export type Leak = { line: number; reason: string };

/** The lines of a file that hold text of the private sources, or what looks like it. */
export function findLeaks(text: string, known: KnownSources): Leak[] {
  const leaks = new Map<number, string>();
  // JSON tools may write Arabic as \u06xx.
  const decoded = text.replace(/\\u(06[0-9a-f]{2})/gi, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );

  const lineStarts = [0];
  decoded.split('\n').forEach((line, i) => {
    lineStarts.push((lineStarts[i] ?? 0) + line.length + 1);
    const runs = line.match(ARABIC_RUN);
    if (!runs) return;
    if (runs.some(isVowelled)) {
      leaks.set(i + 1, 'Arabic with vowel marks');
      return;
    }
    const whole = [line, ...runs, ...(line.match(QUOTED) ?? []).map(unquoted)];
    if (whole.some((s) => known.hashes.has(sha256(s.trim())))) {
      leaks.set(i + 1, 'the exact text of a zikr');
    }
  });

  if (known.phrases.size > 0) {
    let line = 1;
    for (const { phrase, index } of phrasesOf(decoded)) {
      while ((lineStarts[line] ?? Infinity) <= index) line++;
      if (!leaks.has(line) && known.phrases.has(phrase)) {
        leaks.set(line, 'words of the private sources');
      }
    }
  }
  return [...leaks].map(([line, reason]) => ({ line, reason })).sort((a, b) => a.line - b.line);
}
