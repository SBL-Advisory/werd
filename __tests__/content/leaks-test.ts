/**
 * @jest-environment node
 */
// Made-up text only: single letters and nonsense words, never a source's words.
import { createHash } from 'node:crypto';

import {
  bundlePhrases,
  findLeaks,
  forbiddenName,
  isPublicText,
  textOfFile,
  type KnownSources,
} from '../../scripts/content/lib/leaks';

const NOTHING: KnownSources = { hashes: new Set(), phrases: new Set() };
// Built here, so that this file holds no vowelled Arabic itself.
const VOWELLED = 'ب\u064E'.repeat(12);
const VOWELLED_REASON = 'Arabic with vowel marks';

describe('forbidden file names', () => {
  it.each([
    'data/anything.csv',
    'src/content/generated/azkar-bundle.json',
    'azkar-bundle.json',
    'docs/azkar-bundle-old.json',
    'docs/review-report.md',
    'review-report-2.txt',
  ])('refuse %s', (file) => {
    expect(forbiddenName(file)).toBeTruthy();
  });

  it.each(['src/content/annotations.json', 'scripts/content/lib/report.ts', 'docs/PRIVACY.md'])(
    'allow %s',
    (file) => {
      expect(forbiddenName(file)).toBeNull();
    },
  );
});

describe('text of the private sources', () => {
  it('is suspected in vowelled Arabic, by line and without quoting it', () => {
    expect(findLeaks(`first\nconst x = '${VOWELLED}';\nlast`, NOTHING)).toEqual([
      { line: 2, reason: VOWELLED_REASON },
    ]);
  });

  it('is suspected in vowelled Arabic written as escapes', () => {
    const escaped = '\\u0628\\u064E'.repeat(12);
    expect(findLeaks(`{ "x": "${escaped}" }`, NOTHING)).toEqual([
      { line: 1, reason: VOWELLED_REASON },
    ]);
  });

  it('is not suspected in Arabic with a few marks, or in many names on one line', () => {
    const name = 'ب\u064E'.repeat(6);
    expect(findLeaks(`["${name}", "${name}", "${name}"]`, NOTHING)).toEqual([]);
    expect(findLeaks(`${'ب'.repeat(300)}${VOWELLED}`, NOTHING)).toEqual([]);
  });

  it.each([
    ['a string', (text: string) => `  text: '${text}',`],
    ['JSON', (text: string) => JSON.stringify({ text })],
    ['a line of its own', (text: string) => `  ${text}`],
  ])('is found by its hash in %s, vowelled or not', (_, wrap) => {
    const text = 'ببب تتت\nثثث';
    const oneLine = 'ببب تتت 3';
    const hashes = new Set(
      [text, oneLine].map((t) => createHash('sha256').update(t).digest('hex')),
    );
    expect(findLeaks(wrap(oneLine), { ...NOTHING, hashes })).toHaveLength(1);
    expect(findLeaks(JSON.stringify([text]), { ...NOTHING, hashes })).toHaveLength(1);
    expect(findLeaks(wrap('ببب'), { ...NOTHING, hashes })).toEqual([]);
  });

  it('is found by six words in a row, in any language and across lines', () => {
    const phrases = bundlePhrases({ items: [{ note: 'Foo bar, baz qux; (quux) corge grault.' }] });
    const known = { ...NOTHING, phrases };
    expect(findLeaks('x\n// foo bar baz\n// qux quux corge', known)).toEqual([
      { line: 2, reason: 'words of the private sources' },
    ]);
    expect(findLeaks('foo bar baz qux quux garply', known)).toEqual([]);
  });
});

describe('the public Quran text', () => {
  it('is exempt only in its place and unchanged', () => {
    const content = Buffer.from('made up');
    const sums = new Map([['known.txt', createHash('sha256').update(content).digest('hex')]]);
    expect(isPublicText('content-public/quran/known.txt', content, sums)).toBe(true);
    expect(isPublicText('docs/known.txt', content, sums)).toBe(false);
    expect(isPublicText('content-public/quran/other.txt', content, sums)).toBe(false);
    expect(isPublicText('content-public/quran/known.txt', Buffer.from('more'), sums)).toBe(false);
  });
});

describe('textOfFile', () => {
  it('reads UTF-8 and both kinds of UTF-16, and leaves binary files out', () => {
    const utf16 = Buffer.from('\uFEFFab', 'utf16le');
    expect(textOfFile(Buffer.from('ab'))).toBe('ab');
    expect(textOfFile(utf16)).toBe('ab');
    expect(textOfFile(Buffer.from(utf16).swap16())).toBe('ab');
    expect(textOfFile(Buffer.from([1, 0, 2]))).toBeNull();
  });
});
