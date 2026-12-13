import { readFileSync } from 'node:fs';
import path from 'node:path';

import { normalizeArabic } from './normalize';
import { QURAN_DIR } from './paths';
import { dice } from './similarity';
import { parseSums, sha256 } from './sources';

export type VerseRef = { surah: number; ayah: number };
export type Surah = { index: number; name: string; ayahs: number };

export type Quran = {
  /** Uthmani text by "surah:ayah", verbatim from the Tanzil file. */
  uthmani: Map<string, string>;
  /** Normalized simple-clean text by "surah:ayah". For matching only. */
  normalized: Map<string, string>;
  surahs: Surah[];
  sha256: string;
  file: string;
};

export const verseKey = (ref: VerseRef): string => `${ref.surah}:${ref.ayah}`;

function readChecked(file: string): string {
  const raw = readFileSync(path.join(QURAN_DIR, file));
  const expected = parseSums(readFileSync(path.join(QURAN_DIR, 'SHA256SUMS'), 'utf8')).get(file);
  if (!expected) throw new Error(`${file} is not listed in content-public/quran/SHA256SUMS`);
  if (sha256(raw) !== expected) throw new Error(`${file} was changed: its hash no longer matches`);
  return raw.toString('utf8');
}

/** Parses Tanzil's "sura|aya|text" lines. Comment and blank lines are skipped. */
export function parseTanzil(text: string): Map<string, string> {
  const verses = new Map<string, string>();
  for (const line of text.split('\n')) {
    const match = /^(\d+)\|(\d+)\|(.*)$/.exec(line);
    if (match) verses.set(`${match[1]}:${match[2]}`, match[3]!);
  }
  return verses;
}

export function parseSurahs(xml: string): Surah[] {
  return [...xml.matchAll(/<sura index="(\d+)" ayas="(\d+)"[^>]* name="([^"]+)"/g)].map((m) => ({
    index: Number(m[1]),
    ayahs: Number(m[2]),
    name: m[3]!,
  }));
}

export function loadQuran(): Quran {
  const uthmaniText = readChecked('quran-uthmani.txt');
  const uthmani = parseTanzil(uthmaniText);
  const simple = parseTanzil(readChecked('quran-simple-clean.txt'));
  const surahs = parseSurahs(readChecked('quran-data.xml'));
  if (uthmani.size !== 6236 || simple.size !== 6236 || surahs.length !== 114) {
    throw new Error('Tanzil files are incomplete');
  }
  const normalized = new Map<string, string>();
  // Tanzil's 1:1 is the basmala itself; reading it from the file keeps all
  // Quran text out of the code.
  const basmala = normalizeArabic(simple.get('1:1') ?? '');
  for (const [key, text] of simple) {
    normalized.set(key, matchingText(key, normalizeArabic(text), basmala));
  }
  return { uthmani, normalized, surahs, sha256: sha256(uthmaniText), file: 'quran-uthmani.txt' };
}

/**
 * Tanzil prefixes verse 1 of every surah except 1 and 9 with the basmala. For
 * matching, the prefix is dropped so a quoted surah matches with or without it.
 * Displayed text always comes verbatim from the Uthmani file.
 */
export function matchingText(key: string, normalized: string, basmala: string): string {
  const [surah, ayah] = key.split(':').map(Number);
  const prefix = `${basmala} `;
  if (ayah === 1 && surah !== 1 && surah !== 9 && basmala !== '' && normalized.startsWith(prefix)) {
    return normalized.slice(prefix.length);
  }
  return normalized;
}

export type VerseRun = { refs: VerseRef[]; startWord: number; endWord: number };

const MIN_VERSE_WORDS = 3;
const VERSE_DICE = 0.88;

/**
 * Finds runs of complete, consecutive verses quoted in a normalized text.
 * A verse counts when the words at that position match it closely enough
 * to absorb spelling differences between the sources and Tanzil.
 */
export function findVerseRuns(
  key: string,
  quran: Pick<Quran, 'normalized'>,
  index = indexByOpening(quran),
): VerseRun[] {
  const words = key.split(' ');
  const runs: VerseRun[] = [];
  let i = 0;
  while (i < words.length) {
    const found = verseAt(words, i, quran, index);
    if (!found) {
      i++;
      continue;
    }
    const run: VerseRun = { refs: [found.ref], startWord: i, endWord: i + found.length };
    let next = { surah: found.ref.surah, ayah: found.ref.ayah + 1 };
    for (;;) {
      const text = quran.normalized.get(verseKey(next));
      if (!text) break;
      const length = text.split(' ').length;
      const window = words.slice(run.endWord, run.endWord + length).join(' ');
      if (window === '' || dice(window, text) < VERSE_DICE) break;
      run.refs.push(next);
      run.endWord += length;
      next = { surah: next.surah, ayah: next.ayah + 1 };
    }
    // A lone basmala is the opening of a surah being quoted, not Al-Fatiha 1:1.
    if (run.refs.length === 1 && run.refs[0]!.surah === 1 && run.refs[0]!.ayah === 1) {
      i++;
      continue;
    }
    runs.push(run);
    i = run.endWord;
  }
  return runs;
}

type OpeningIndex = Map<string, VerseRef[]>;

export function indexByOpening(quran: Pick<Quran, 'normalized'>): OpeningIndex {
  const index: OpeningIndex = new Map();
  for (const [key, text] of quran.normalized) {
    const words = text.split(' ');
    if (words.length < MIN_VERSE_WORDS) continue;
    const opening = words[0]!;
    const [surah, ayah] = key.split(':').map(Number) as [number, number];
    const list = index.get(opening) ?? [];
    list.push({ surah, ayah });
    index.set(opening, list);
  }
  return index;
}

function verseAt(
  words: string[],
  at: number,
  quran: Pick<Quran, 'normalized'>,
  index: OpeningIndex,
): { ref: VerseRef; length: number } | null {
  let best: { ref: VerseRef; length: number; score: number } | null = null;
  for (const ref of index.get(words[at]!) ?? []) {
    const text = quran.normalized.get(verseKey(ref))!;
    const length = text.split(' ').length;
    if (at + length > words.length) continue;
    const score = dice(words.slice(at, at + length).join(' '), text);
    const better = !best || length > best.length || (length === best.length && score > best.score);
    if (score >= VERSE_DICE && better) {
      best = { ref, length, score };
    }
  }
  return best && { ref: best.ref, length: best.length };
}
