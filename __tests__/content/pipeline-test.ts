/**
 * @jest-environment node
 */
// A small synthetic corpus of ordinary sentences stands in for the private sources.
import { createHash } from 'node:crypto';

import { classifyDorar } from '../../scripts/content/lib/classify';
import { duplicatePairs, matchAll } from '../../scripts/content/lib/match';
import {
  buildBundle,
  looksComplete,
  type BuildInput,
  type Decisions,
} from '../../scripts/content/lib/merge';
import {
  findVerseRuns,
  matchingText,
  parseTanzil,
  type Quran,
} from '../../scripts/content/lib/quran';
import { parseSums } from '../../scripts/content/lib/sources';
import type { DorarRow, HisnRow } from '../../scripts/content/lib/sources';
import { pendingReview, validateBundle } from '../../scripts/content/lib/validate';

const hash = (text: string) => createHash('sha256').update(text).digest('hex');

const hisnRow = (chapter: number, n: number, arabic: string, english = ''): HisnRow => ({
  id: `hisn-${chapter}-${n}`,
  position: n,
  sourceNumber: String(n),
  chapter,
  chapterEnglish: `Chapter ${chapter}`,
  chapterArabic: `الباب ${chapter}`,
  arabic,
  english,
  reference: `Reference ${chapter}-${n}`,
});

const dorarRow = (
  rowId: number,
  chapter: string,
  pageId: number,
  title: string,
  text = '',
  references = '',
): DorarRow => ({
  id: `dorar-${rowId}`,
  rowId,
  pageId,
  chapter,
  section: 'الفصل',
  subsection: '',
  topic: 'الموضوع',
  itemNo: '1',
  title,
  text,
  references,
  referencesCount: references ? 1 : 0,
  sourceUrl: `https://example.org/${pageId}`,
});

const WENT = 'ذهب الولد الى المدرسة مبكرا كل يوم';
const DRANK = 'شرب القط الصغير الحليب الدافئ في المطبخ الكبير صباحا';
const READ = 'قرأ الطالب الكتاب الجديد في المكتبة العامة';

const hisnRows = [
  hisnRow(1, 1, `${WENT} (ثلاث مرات)`, 'He went to school early.'),
  hisnRow(1, 2, DRANK, 'The cat drank the milk'),
  hisnRow(2, 1, READ, 'The student read.'),
];

const dorarRows = [
  dorarRow(1, 'باب المقدمات', 90, '1- كلام عام في المقدمة'),
  dorarRow(10, 'باب الأذكار', 100, `1- ${WENT} (ثلاث مرات)`, `قال ((${WENT}))`, '[1] أخرجه فلان'),
  dorarRow(11, 'باب الأذكار', 100, `2- ${WENT}`, `وفي رواية ((${WENT}))`, '[2] أخرجه آخر'),
  dorarRow(12, 'باب الأذكار', 101, 'فائدة:', `روي ${DRANK} وهو ضعيف`, ''),
  dorarRow(13, 'باب الأذكار', 102, '3- قرأ الولد قصة قصيرة', 'نص لا يذكره', ''),
];

const quran: Quran = {
  uthmani: new Map([
    ['1:1', 'نص عثماني أول'],
    ['1:2', 'نص عثماني ثان'],
  ]),
  normalized: new Map([
    ['1:1', 'قرا الطالب الكتاب الجديد'],
    ['1:2', 'في المكتبه العامه'],
  ]),
  surahs: [],
  sha256: 'test',
  file: 'test.txt',
};

const noDecisions: Decisions = {
  confirmedWording: [],
  confirmedMerges: [],
  rejectedMerges: [],
  distinctPairs: [],
  disputeDecisions: [],
  confirmedVerses: {},
  reviewedVerseItems: [],
};

function input(overrides: Partial<BuildInput> = {}): BuildInput {
  return {
    hisn: { file: 'hisn.csv', sha256: 'h', rows: hisnRows },
    dorar: { file: 'dorar.csv', sha256: 'd', rows: dorarRows },
    quran,
    decisions: noDecisions,
    collections: {
      'morning-evening': { dorarPages: [100], hisnChapters: [1] },
      sleep: { dorarPages: [], hisnChapters: [2] },
      waking: { dorarPages: [], hisnChapters: [] },
      'after-prayer': { dorarPages: [], hisnChapters: [] },
    },
    annotations: new Map(),
    hash,
    signOff: null,
    ...overrides,
  };
}

describe('classifyDorar', () => {
  const kinds = Object.fromEntries(classifyDorar(dorarRows).map((r) => [r.id, r.kind]));

  it('leaves the first chapter out of scope', () => expect(kinds['dorar-1']).toBe('out-of-scope'));
  it('confirms wording quoted in its own evidence', () =>
    expect(kinds['dorar-10']).toBe('wording'));
  it('treats remarks as notes', () => expect(kinds['dorar-12']).toBe('note'));
  it('flags wording its evidence does not quote', () =>
    expect(kinds['dorar-13']).toBe('wording-unconfirmed'));
});

describe('matching', () => {
  it('grades exact, near and unrelated pairs', () => {
    const matches = matchAll(
      [
        { id: 'a', key: 'ذهب الولد الي المدرسه مبكرا' },
        { id: 'b', key: 'ذهب الولد الي المدرسه مبكرا جدا' },
        { id: 'c', key: 'شرب القط الحليب' },
      ],
      [{ id: 'x', key: 'ذهب الولد الي المدرسه مبكرا' }],
    );
    expect(matches.map((m) => m.kind)).toEqual(['exact', 'near', 'none']);
    expect(matches[0]!.mutual).toBe(true);
    expect(matches[1]!.mutual).toBe(false);
  });

  it('finds exact and near duplicates inside one list', () => {
    const pairs = duplicatePairs([
      { id: 'a', key: 'ذهب الولد الي المدرسه مبكرا' },
      { id: 'b', key: 'ذهب الولد الي المدرسه مبكرا' },
      { id: 'c', key: 'ذهب الولد الي المدرسه مبكرا جدا' },
    ]);
    expect(pairs.exact).toEqual([{ a: 'a', b: 'b', dice: 1 }]);
    expect(pairs.near.length).toBe(2);
  });
});

describe('quran helpers', () => {
  it('parses Tanzil lines and skips the notice', () => {
    const map = parseTanzil('1|1|alpha\n1|2|beta\n\n# notice line\n');
    expect([...map]).toEqual([
      ['1:1', 'alpha'],
      ['1:2', 'beta'],
    ]);
  });

  it('finds runs of consecutive verses quoted in a text', () => {
    const runs = findVerseRuns('ثم قرا الطالب الكتاب الجديد في المكتبه العامه', quran);
    expect(runs).toEqual([
      {
        refs: [
          { surah: 1, ayah: 1 },
          { surah: 1, ayah: 2 },
        ],
        startWord: 1,
        endWord: 8,
      },
    ]);
  });
});

describe('verse matching edges', () => {
  // A synthetic stand-in for the opening line Tanzil prefixes to verse 1.
  const basmala = 'عنوان الفصل الاول هنا';

  it('drops the basmala prefix Tanzil puts on verse 1, except in surahs 1 and 9', () => {
    expect(matchingText('2:1', `${basmala} ذهب الولد`, basmala)).toBe('ذهب الولد');
    expect(matchingText('1:1', basmala, basmala)).toBe(basmala);
    expect(matchingText('9:1', `${basmala} ذهب الولد`, basmala)).toBe(`${basmala} ذهب الولد`);
    expect(matchingText('2:2', `${basmala} ذهب الولد`, basmala)).toBe(`${basmala} ذهب الولد`);
  });

  it('does not read a lone opening line as verse 1:1', () => {
    const q = {
      normalized: new Map([
        ['1:1', basmala],
        ['1:2', 'شرب القط الحليب الدافئ'],
        ['7:1', 'ذهب الولد الي البيت مسرعا'],
      ]),
    };
    expect(findVerseRuns(`${basmala} ذهب الولد الي البيت مسرعا`, q).map((r) => r.refs)).toEqual([
      [{ surah: 7, ayah: 1 }],
    ]);
    expect(findVerseRuns(`${basmala} شرب القط الحليب الدافئ`, q).map((r) => r.refs)).toEqual([
      [
        { surah: 1, ayah: 1 },
        { surah: 1, ayah: 2 },
      ],
    ]);
  });

  it('never matches a verse longer than the remaining text', () => {
    const q = { normalized: new Map([['5:1', 'ذهب الولد الي البيت']]) };
    expect(findVerseRuns('ذهب الولد الي', q)).toEqual([]);
  });
});

describe('parseSums', () => {
  it('reads both sha256sum line styles and ignores CRLF', () => {
    const a = 'a'.repeat(64);
    const b = 'b'.repeat(64);
    const sums = parseSums(`${a} *one.txt\r\n${b}  two.file.txt\n`);
    expect(sums.get('one.txt')).toBe(a);
    expect(sums.get('two.file.txt')).toBe(b);
  });
});

describe('looksComplete', () => {
  it('marks English that stops mid-sentence', () => {
    expect(looksComplete('He went to school.')).toBe(true);
    expect(looksComplete('The cat drank the')).toBe(false);
  });
});

describe('buildBundle', () => {
  const { bundle, review } = buildBundle(input());
  const byId = new Map(bundle.items.map((i) => [i.id, i]));

  it('stores one copy for exact duplicates across and within sources', () => {
    expect(bundle.items.map((i) => i.id).sort()).toEqual(['dorar-10', 'hisn-1-2', 'hisn-2-1']);
    expect(byId.get('dorar-10')!.sourceIds).toEqual(['dorar-10', 'dorar-11', 'hisn-1-1']);
  });

  it('shows Dorar wording with Hisn English and keeps both references', () => {
    const item = byId.get('dorar-10')!;
    expect(item.arabic).toBe(dorarRows[1]!.title);
    expect(item.english).toEqual({
      text: 'He went to school early.',
      sourceId: 'hisn-1-1',
      complete: true,
    });
    expect(item.references.map((r) => r.sourceId)).toEqual(['dorar-10', 'dorar-11', 'hisn-1-1']);
    expect(item.count).toBe(3);
  });

  it('marks incomplete English', () => {
    expect(byId.get('hisn-1-2')!.english?.complete).toBe(false);
    expect(review.incompleteEnglish).toContain('hisn-1-2');
  });

  it('copies verses from the Tanzil text', () => {
    expect(byId.get('hisn-2-1')!.verses).toEqual([
      { surah: 1, ayah: 1, text: 'نص عثماني أول' },
      { surah: 1, ayah: 2, text: 'نص عثماني ثان' },
    ]);
  });

  it('keeps unconfirmed Dorar wording out until review confirms it', () => {
    expect(byId.has('dorar-13')).toBe(false);
    expect(review.unconfirmedWording.map((r) => r.id)).toContain('dorar-13');
    const confirmed = buildBundle(
      input({ decisions: { ...noDecisions, confirmedWording: ['dorar-13'] } }),
    );
    expect(confirmed.bundle.items.map((i) => i.id)).toContain('dorar-13');
  });

  it('proposes a dispute but removes the zikr only once confirmed', () => {
    expect(review.disputeProposals).toEqual([
      { itemId: 'hisn-1-2', dorarRow: 'dorar-12', decision: 'pending' },
    ]);
    expect(byId.has('hisn-1-2')).toBe(true);
    expect(bundle.collections.find((c) => c.id === 'morning-evening')!.itemIds).toEqual([
      'dorar-10',
      'hisn-1-2',
    ]);

    const decided = buildBundle(
      input({
        decisions: {
          ...noDecisions,
          disputeDecisions: [{ itemId: 'hisn-1-2', dorarRow: 'dorar-12', decision: 'confirmed' }],
        },
      }),
    ).bundle;
    expect(decided.items.map((i) => i.id)).not.toContain('hisn-1-2');
    expect(JSON.stringify(decided.library)).not.toContain('"hisn-1-2"');
    expect(validateBundle(decided, quran)).toEqual([]);
    expect(decided.collections.find((c) => c.id === 'morning-evening')!.itemIds).toEqual([
      'dorar-10',
    ]);
    expect(validateBundle(decided, quran)).toEqual([]);
  });

  it('keeps the same wording with different counts as separate azkar', () => {
    const extra = [
      ...hisnRows,
      hisnRow(3, 1, 'قال الرجل كلاما طيبا لجاره (عشر مرات)'),
      hisnRow(3, 2, 'قال الرجل كلاما طيبا لجاره (مئة مرة)'),
    ];
    const result = buildBundle(input({ hisn: { file: 'hisn.csv', sha256: 'h', rows: extra } }));
    const counts = result.bundle.items
      .filter((i) => i.id.startsWith('hisn-3-'))
      .map((i) => i.count);
    expect(counts).toEqual([10, 100]);
    expect(result.review.sameWordingDifferentCounts).toEqual([
      { a: 'hisn-3-1', b: 'hisn-3-2', dice: 1 },
    ]);
    expect(validateBundle(result.bundle, quran)).toEqual([]);
  });

  it('removes the whole stored zikr when a member merged into it is confirmed weak', () => {
    const removed = buildBundle(
      input({
        decisions: {
          ...noDecisions,
          confirmedMerges: [['dorar-10', 'hisn-1-2']],
          disputeDecisions: [{ itemId: 'hisn-1-2', dorarRow: 'dorar-12', decision: 'confirmed' }],
        },
      }),
    ).bundle;
    const ids = removed.items.flatMap((i) => i.sourceIds);
    expect(ids).not.toContain('dorar-10');
    expect(ids).not.toContain('hisn-1-2');
    expect(validateBundle(removed, quran)).toEqual([]);
  });

  it('keeps a rejected exact pair apart without failing', () => {
    const result = buildBundle(
      input({ decisions: { ...noDecisions, rejectedMerges: [['dorar-10', 'dorar-11']] } }),
    );
    const ids = result.bundle.items.map((i) => i.id);
    expect(ids).toContain('dorar-10');
    expect(ids).toContain('dorar-11');
  });

  it('is signed off only when the sign-off matches both sources and the open items', () => {
    expect(bundle.signedOff).toBe(false);
    const acceptedOpenItems = pendingReview(review);
    const ok = buildBundle(
      input({ signOff: { hisnSha256: 'h', dorarSha256: 'd', acceptedOpenItems } }),
    );
    expect(ok.bundle.signedOff).toBe(true);
    const stale = buildBundle(
      input({ signOff: { hisnSha256: 'h', dorarSha256: 'old', acceptedOpenItems } }),
    );
    expect(stale.bundle.signedOff).toBe(false);
  });

  it('voids the sign-off when more review items are open than it accepted', () => {
    const open = Object.entries(pendingReview(review)).find(([, n]) => n > 0);
    expect(open).toBeDefined();
    const [kind, n] = open!;
    const fewer = { ...pendingReview(review), [kind]: n - 1 };
    const result = buildBundle(
      input({ signOff: { hisnSha256: 'h', dorarSha256: 'd', acceptedOpenItems: fewer } }),
    );
    expect(result.bundle.signedOff).toBe(false);
  });

  it('lists automatically detected verses until they are reviewed', () => {
    expect(review.autoVerses).toEqual([{ id: 'hisn-2-1', refs: '1:1, 1:2' }]);
    const reviewed = buildBundle(
      input({ decisions: { ...noDecisions, reviewedVerseItems: ['hisn-2-1'] } }),
    );
    expect(reviewed.review.autoVerses).toEqual([]);
  });

  it('produces a valid bundle', () => {
    expect(validateBundle(bundle, quran)).toEqual([]);
  });

  it('reports annotations whose source text changed', () => {
    const stale = new Map([['dorar-10', { id: 'dorar-10', sha256: 'f'.repeat(64), segments: [] }]]);
    expect(buildBundle(input({ annotations: stale })).review.staleAnnotations).toEqual([
      'dorar-10',
    ]);
  });

  it('uses committed annotations when the hash still matches', () => {
    const text = dorarRows[1]!.title;
    const custom = [{ kind: 'wording' as const, start: 0, end: text.length }];
    const committed = new Map([
      ['dorar-10', { id: 'dorar-10', sha256: hash(text), segments: custom }],
    ]);
    const item = buildBundle(input({ annotations: committed })).bundle.items.find(
      (i) => i.id === 'dorar-10',
    )!;
    expect(item.segments).toEqual(custom);
  });
});

describe('validateBundle', () => {
  const { bundle } = buildBundle(input());

  it('rejects a daily list that names a zikr the bundle does not have', () => {
    const broken = structuredClone(bundle);
    broken.items = broken.items.filter((i) => i.id !== 'hisn-1-2');
    expect(validateBundle(broken, quran)).toContain(
      'Collection morning-evening lists unknown item hisn-1-2',
    );
  });

  it('rejects verse text that differs from Tanzil', () => {
    const broken = structuredClone(bundle);
    broken.items.find((i) => i.id === 'hisn-2-1')!.verses[0]!.text = 'نص مختلف';
    expect(validateBundle(broken, quran)).toContain(
      'hisn-2-1: verse 1:1 is not byte-identical to Tanzil',
    );
  });

  it('rejects segments that do not rejoin to the text', () => {
    const broken = structuredClone(bundle);
    broken.items[0]!.segments = [{ kind: 'wording', start: 0, end: 2 }];
    expect(validateBundle(broken).some((e) => e.includes('Segments end at 2'))).toBe(true);
  });
});
