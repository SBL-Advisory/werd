/**
 * @jest-environment node
 */
// A small synthetic corpus of ordinary sentences stands in for the private sources.
import { createHash } from 'node:crypto';

import { classifyDorar } from '../../scripts/content/lib/classify';
import { phraseIsBesideQuote, proposeOwnRow } from '../../scripts/content/lib/disputes';
import { checkHisnIds } from '../../scripts/content/lib/hisn-ids';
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
import { renderReport } from '../../scripts/content/lib/report';
import { parseHisn, parseSums, splitRetired } from '../../scripts/content/lib/sources';
import type { DorarRow, HisnRow } from '../../scripts/content/lib/sources';
import {
  openItems,
  pendingReview,
  shippingErrors,
  validateBundle,
  withoutEnglish,
} from '../../scripts/content/lib/validate';

// Stands for a reference that names one of the two collectors. No made-up
// sentence here is given their names, so the real matcher has its own test.
const CITED = 'CITED';
jest.mock('../../scripts/content/lib/disputes', () => {
  const actual = jest.requireActual<typeof import('../../scripts/content/lib/disputes')>(
    '../../scripts/content/lib/disputes',
  );
  return { ...actual, namesBukhariOrMuslim: jest.fn((text: string) => text.includes('CITED')) };
});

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
  bracketCounts: {},
  ownerCounts: {},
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
  const { bundle, review, approvedSha256 } = buildBundle(input());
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
      input({ signOff: { hisnSha256: 'h', dorarSha256: 'd', acceptedOpenItems, approvedSha256 } }),
    );
    expect(ok.bundle.signedOff).toBe(true);
    const stale = buildBundle(
      input({
        signOff: { hisnSha256: 'h', dorarSha256: 'old', acceptedOpenItems, approvedSha256 },
      }),
    );
    expect(stale.bundle.signedOff).toBe(false);
  });

  it('voids the sign-off when more review items are open than it accepted', () => {
    const open = Object.entries(pendingReview(review)).find(([, n]) => n > 0);
    expect(open).toBeDefined();
    const [kind, n] = open!;
    const fewer = { ...pendingReview(review), [kind]: n - 1 };
    const result = buildBundle(
      input({
        signOff: { hisnSha256: 'h', dorarSha256: 'd', acceptedOpenItems: fewer, approvedSha256 },
      }),
    );
    expect(result.bundle.signedOff).toBe(false);
  });

  it('voids the sign-off when the content changes and the number of open items does not', () => {
    const signOff = {
      hisnSha256: 'h',
      dorarSha256: 'd',
      acceptedOpenItems: pendingReview(review),
      approvedSha256,
    };
    const split = buildBundle(
      input({
        signOff,
        decisions: { ...noDecisions, rejectedMerges: [['dorar-10', 'dorar-11']] },
      }),
    );
    expect(pendingReview(split.review)).toEqual(pendingReview(review));
    expect(split.bundle.signedOff).toBe(false);

    const annotations = new Map(buildBundle(input()).annotations.map((a) => [a.id, a]));
    const text = dorarRows[1]!.title;
    annotations.get('dorar-10')!.segments = [{ kind: 'wording', start: 0, end: text.length }];
    expect(buildBundle(input({ signOff, annotations })).bundle.signedOff).toBe(false);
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

describe('counts in brackets that are not count notes', () => {
  const BARE = 'جلس الجد (ثلاثا وثلاثين) ثم نام (أربعا)';
  const withRow = (bracketCounts: Record<string, number[]>, arabic = BARE) =>
    buildBundle(
      input({
        hisn: { file: 'hisn.csv', sha256: 'h', rows: [...hisnRows, hisnRow(4, 1, arabic)] },
        decisions: { ...noDecisions, bracketCounts },
      }),
    );
  const stored = (result: ReturnType<typeof withRow>) =>
    result.bundle.items.find((i) => i.id === 'hisn-4-1')!;

  it('are open for review until they are listed by ID', () => {
    const result = withRow({});
    expect(stored(result).count).toBeNull();
    expect(result.review.unreadCounts.map((u) => u.id)).toEqual(['hisn-4-1', 'hisn-4-1']);
    expect(result.review.bracketCountsToApprove).toEqual({ 'hisn-4-1': [33, 4] });
  });

  it('give the counter their sum once listed, and stay in the text', () => {
    const result = withRow({ 'hisn-4-1': [33, 4] });
    expect(stored(result).count).toBe(37);
    expect(stored(result).segments).toEqual([{ kind: 'wording', start: 0, end: BARE.length }]);
    expect(result.review.unreadCounts).toEqual([]);
    expect(result.review.wrongBracketCounts).toEqual([]);
  });

  it('are refused when the list and the source differ, or the zikr is not there', () => {
    expect(withRow({ 'hisn-4-1': [33, 5] }).review.wrongBracketCounts).toEqual([
      { id: 'hisn-4-1', listed: [33, 5], source: [33, 4] },
    ]);
    expect(withRow({ 'hisn-4-1': [33, 4], 'hisn-9-9': [3] }).review.wrongBracketCounts).toEqual([
      { id: 'hisn-9-9', listed: [3], source: [] },
    ]);
  });

  it('include a note too long to be a count note, which is shown as wording', () => {
    const long = `جلس الجد (${'كلمة '.repeat(12)}ثلاث مرات)`;
    const result = withRow({ 'hisn-4-1': [3] }, long);
    expect(stored(result).count).toBe(3);
    expect(stored(result).segments).toEqual([{ kind: 'wording', start: 0, end: long.length }]);
    expect(result.review.longCountNotes).toEqual([{ id: 'hisn-4-1', words: 14 }]);
  });
});

describe('the grounds of a dispute', () => {
  const key = 'شرب القط الصغير الحليب الدافي في المطبخ الكبير صباحا';
  const OTHER = 'نام الكلب الكبير تحت الشجرة في الحديقة البعيدة مساء';

  it('tells a phrase beside the quoted words from one beside another passage', () => {
    const at = (references: string, text = `قال ((${DRANK})) [1] وقال ((${OTHER})) [2]`) =>
      phraseIsBesideQuote({ text, references }, key);
    expect(at('[1] ضعيف [2] مرجع')).toBe(true);
    expect(at('[1] مرجع [2] ضعيف')).toBe(false);
    // Two markers on the same words, and a remark that opens the next passage.
    expect(at('[1] مرجع [2] ضعيف', `قال ((${DRANK})) [1] [2] وقال ((${OTHER}))`)).toBe(true);
    expect(at('[1] مرجع', `قال ((${DRANK})) [1] لا يصح`)).toBe(true);
    expect(at('[1] ضعيف', `قال ((${OTHER})) [1]`)).toBeNull();
  });

  const accuser = dorarRow(
    20,
    'باب الأذكار',
    103,
    'فائدة:',
    `قال ((${DRANK})) [5] وقال ((${OTHER})) [6]`,
    '[5] مرجع [6] ضعيف',
  );
  const cited = dorarRow(
    21,
    'باب الأذكار',
    104,
    `1- ${OTHER}`,
    `قال ((${OTHER})) [7]`,
    `[7] ${CITED}`,
  );
  const ownWeak = dorarRow(
    22,
    'باب الأذكار',
    105,
    '1- ركض الحصان السريع',
    'قال ((ركض الحصان السريع)) [8]',
    '[8] ضعيف',
  );
  const build = (disputeDecisions: Decisions['disputeDecisions']) =>
    buildBundle(
      input({
        dorar: {
          file: 'dorar.csv',
          sha256: 'd',
          rows: [...dorarRows.filter((r) => r.rowId !== 12), accuser, cited, ownWeak],
        },
        decisions: { ...noDecisions, disputeDecisions },
      }),
    );
  const confirmed = [
    { itemId: 'hisn-1-2', dorarRow: 'dorar-20', decision: 'confirmed' as const },
    { itemId: 'dorar-21', dorarRow: 'dorar-20', decision: 'confirmed' as const },
  ];

  it('asks for a second look at removals whose grounds are weak', () => {
    const { review, bundle } = build(confirmed);
    expect(review.removedToRecheck).toEqual([
      { itemId: 'dorar-21', ownRowCites: true, phraseIsElsewhere: false },
      { itemId: 'hisn-1-2', ownRowCites: false, phraseIsElsewhere: true },
    ]);
    expect(pendingReview(review)['Removed azkar to decide again']).toBe(2);
    // The question alone brings nothing back.
    expect(bundle.items.map((i) => i.id)).not.toContain('dorar-21');
    const kept = build(confirmed.map((d) => ({ ...d, decision: 'rejected' as const })));
    expect(kept.review.removedToRecheck).toEqual([]);
    expect(kept.bundle.items.map((i) => i.id)).toEqual(
      expect.arrayContaining(['dorar-21', 'hisn-1-2']),
    );
  });

  it('asks about a zikr whose own row holds a weakness phrase, however short it is', () => {
    const { review, bundle } = build(confirmed);
    const kind = 'Azkar whose own row holds a weakness phrase, not decided';
    expect(openItems(review)[kind]).toEqual(['dorar-22']);
    expect(bundle.items.map((i) => i.id)).toContain('dorar-22');
    expect(review.tooShortToCheck).toContain('dorar-22');

    const removed = build([
      ...confirmed,
      { itemId: 'dorar-22', dorarRow: 'dorar-22', decision: 'confirmed' },
    ]);
    expect(openItems(removed.review)[kind]).toEqual([]);
    expect(removed.bundle.items.map((i) => i.id)).not.toContain('dorar-22');
  });

  it('reads the English references of Hisn for the same phrase', () => {
    const row = (reference: string) => ({ ...hisnRow(5, 1, WENT), reference });
    expect(proposeOwnRow([], [row('Someone said it is weak.')])).toHaveLength(1);
    expect(proposeOwnRow([], [row('Reported in the weekly notes.')])).toEqual([]);
  });

  it('stops at a zikr with both confirmed and rejected lines, whichever merged row they name', () => {
    const merged = [['hisn-1-2', 'dorar-21']] as [string, string][];
    const mixed = (first: 'confirmed' | 'rejected', second: 'confirmed' | 'rejected') =>
      buildBundle(
        input({
          dorar: { file: 'dorar.csv', sha256: 'd', rows: [...dorarRows, accuser, cited] },
          decisions: {
            ...noDecisions,
            confirmedMerges: merged,
            disputeDecisions: [
              { itemId: 'dorar-21', dorarRow: 'dorar-20', decision: first },
              { itemId: 'hisn-1-2', dorarRow: 'dorar-20', decision: second },
            ],
          },
        }),
      ).review.mixedDecisions;
    expect(mixed('confirmed', 'confirmed')).toEqual([]);
    expect(mixed('rejected', 'rejected')).toEqual([]);
    expect(mixed('rejected', 'confirmed')).toEqual([
      {
        id: 'dorar-21',
        lines: [
          { itemId: 'dorar-21', dorarRow: 'dorar-20', decision: 'rejected' },
          { itemId: 'hisn-1-2', dorarRow: 'dorar-20', decision: 'confirmed' },
        ],
      },
    ]);
  });

  it('names decisions that no proposal stands behind any more', () => {
    const { review } = build([
      ...confirmed,
      { itemId: 'hisn-2-1', dorarRow: 'dorar-20', decision: 'confirmed' },
    ]);
    expect(review.unmatchedDecisions).toEqual([{ itemId: 'hisn-2-1', dorarRow: 'dorar-20' }]);
  });

  it('puts these azkar at the top of the report and the sign-off lines at its end', () => {
    const { review, bundle, approvedSha256 } = build(confirmed);
    const rows = [...dorarRows, accuser, cited, ownWeak];
    const lookup = {
      hisn: new Map(hisnRows.map((r) => [r.id, r])),
      dorar: new Map(rows.map((r) => [r.id, r])),
    };
    const report = renderReport(bundle, review, lookup, 'now', approvedSha256, {}, {});
    const places = ['#### dorar-21', '#### hisn-1-2', '#### dorar-22', '## Summary'].map((x) =>
      report.indexOf(x),
    );
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(report).toContain('beside ANOTHER passage');
    expect(report.indexOf(`approvedSha256: '${approvedSha256}'`)).toBeGreaterThan(places[3]!);
  });
});

describe('azkar that leave the app without a decision', () => {
  const recorded = new Map(buildBundle(input()).annotations.map((a) => [a.id, a]));
  const vanished = (overrides: Partial<BuildInput>) =>
    buildBundle(input({ annotations: recorded, ...overrides })).review.vanished;

  it('are named when their row is gone or became part of another zikr', () => {
    expect(vanished({})).toEqual([]);
    const without = (rowId: number) => ({
      dorar: {
        file: 'dorar.csv',
        sha256: 'd',
        rows: dorarRows.filter((r) => r.rowId !== rowId),
      },
    });
    expect(vanished(without(10))).toEqual([{ id: 'dorar-10', nowIn: null }]);
    expect(
      vanished({ decisions: { ...noDecisions, confirmedMerges: [['dorar-10', 'hisn-2-1']] } }),
    ).toEqual([{ id: 'hisn-2-1', nowIn: 'dorar-10' }]);
  });

  it('are not named when a decision removed them', () => {
    const disputeDecisions = [
      { itemId: 'hisn-1-2', dorarRow: 'dorar-12', decision: 'confirmed' as const },
    ];
    expect(vanished({ decisions: { ...noDecisions, disputeDecisions } })).toEqual([]);
  });
});

describe('azkar that say how often without a bracket', () => {
  const rows = [...hisnRows, hisnRow(6, 1, 'نادى الجد حفيده ثلاث مرات قبل الغداء')];
  const said = dorarRow(
    30,
    'باب الأذكار',
    106,
    '1- لعبت البنت في الحديقة',
    'قال ((لعبت البنت في الحديقة)) سبع مرات',
  );
  const build = (ownerCounts: Record<string, number>) =>
    buildBundle(
      input({
        hisn: { file: 'hisn.csv', sha256: 'h', rows },
        dorar: { file: 'dorar.csv', sha256: 'd', rows: [...dorarRows, said] },
        decisions: { ...noDecisions, ownerCounts },
      }),
    );
  const countOf = (bundle: { items: { id: string; count: number | null }[] }, id: string) =>
    bundle.items.find((i) => i.id === id)!.count;

  it('are listed for the owner and left without a count', () => {
    const { bundle, review } = build({});
    expect(review.possibleCounts).toEqual([
      { id: 'dorar-30', where: 'evidence' },
      { id: 'hisn-6-1', where: 'text' },
    ]);
    expect(openItems(review)['Azkar that say how often, without a count']).toHaveLength(2);
    for (const id of ['dorar-30', 'hisn-6-1']) {
      expect(bundle.items.find((i) => i.id === id)!.count).toBeNull();
    }
  });

  it('count as often as the owner decided, and are no longer asked about', () => {
    const { bundle, review } = build({ 'dorar-30': 3, 'hisn-6-1': 100 });
    expect(countOf(bundle, 'dorar-30')).toBe(3);
    expect(countOf(bundle, 'hisn-6-1')).toBe(100);
    expect(review.possibleCounts).toEqual([]);
    expect(review.unmatchedOwnerCounts).toEqual([]);
  });

  it('stay at one tap without a count when the owner decided so', () => {
    const { bundle, review } = build({ 'hisn-6-1': 1 });
    expect(countOf(bundle, 'hisn-6-1')).toBeNull();
    expect(review.possibleCounts).toEqual([{ id: 'dorar-30', where: 'evidence' }]);
  });

  it('need another approval when the owner changes a count', () => {
    expect(build({ 'hisn-6-1': 3 }).approvedSha256).not.toBe(
      build({ 'hisn-6-1': 7 }).approvedSha256,
    );
  });

  it('reports a count for a zikr that raises no such question', () => {
    const { bundle, review } = build({ 'hisn-1-1': 7, 'hisn-99-1': 3 });
    expect(review.unmatchedOwnerCounts).toEqual(['hisn-1-1', 'hisn-99-1']);
    expect(countOf(bundle, 'hisn-6-1')).toBeNull();
  });
});

describe('withoutEnglish', () => {
  it('drops the translation and changes nothing else', () => {
    const { items } = buildBundle(input()).bundle;
    expect(items.some((i) => i.english)).toBe(true);
    const shipped = withoutEnglish(items);
    expect(shipped).toEqual(items.map((i) => ({ ...i, english: null })));
    expect(JSON.stringify(shipped)).not.toContain('school');
  });

  it('is enforced on what is written', () => {
    const { bundle } = buildBundle(input());
    expect(shippingErrors(bundle)).toHaveLength(bundle.items.filter((i) => i.english).length);
    expect(shippingErrors(bundle)[0]).toContain('dorar-10');
    expect(shippingErrors({ ...bundle, items: withoutEnglish(bundle.items) })).toEqual([]);
  });
});

describe('Hisn IDs', () => {
  const texts = ['واحد', 'اثنان', 'ثلاثة'];
  const load = (arabic: string[]) =>
    splitRetired(parseHisn(arabic.map((a) => ({ 'Category number': '7', Arabic: a }))));
  const recorded = Object.fromEntries(load(texts).rows.map((r) => [r.id, hash(r.arabic)]));
  const check = (arabic: string[]) => {
    const { rows, retired } = load(arabic);
    return checkHisnIds(rows, retired, recorded, hash);
  };
  const clean = { moved: [], missing: [], changed: [], added: [] };

  it('stay as they are for the same rows and for a row added at the end', () => {
    expect(check(texts)).toEqual(clean);
    expect(check([...texts, 'أربعة'])).toEqual({ ...clean, added: ['hisn-7-4'] });
  });

  it('are found to move when a row is put in or taken out', () => {
    expect(check(['واحد', 'جديد', 'اثنان', 'ثلاثة']).moved).toEqual([
      { from: 'hisn-7-2', to: 'hisn-7-3' },
      { from: 'hisn-7-3', to: 'hisn-7-4' },
    ]);
    expect(check(['واحد', 'ثلاثة'])).toMatchObject({
      moved: [{ from: 'hisn-7-3', to: 'hisn-7-2' }],
      missing: ['hisn-7-3'],
    });
  });

  it('keep the place of a row whose Arabic was emptied', () => {
    expect(load(['واحد', ' ', 'ثلاثة']).rows.map((r) => r.id)).toEqual(['hisn-7-1', 'hisn-7-3']);
    expect(check(['واحد', '', 'ثلاثة'])).toEqual(clean);
  });

  it('report a text corrected in place as changed, not moved', () => {
    expect(check(['واحد', 'اثنتان', 'ثلاثة'])).toEqual({ ...clean, changed: ['hisn-7-2'] });
  });
});
