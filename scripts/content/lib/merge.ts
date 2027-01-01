import type {
  AzkarBundle,
  Collection,
  CollectionId,
  LibraryNode,
  Segment,
  Zikr,
} from '../../../src/features/azkar/domain/schema';
import { classifyDorar, type ClassifiedDorarRow } from './classify';
import { mentionsTimes, parseCount } from './counts';
import {
  canBeChecked,
  namesBukhariOrMuslim,
  phraseIsBesideQuote,
  proposeDisputes,
  proposeOwnRow,
  type DisputeProposal,
} from './disputes';
import { duplicatePairs, matchAll, type Match, type Pair } from './match';
import { approvalHash, pendingReview } from './validate';
import { normalizeArabic, normalizedWords } from './normalize';
import { findVerseRuns, indexByOpening, verseKey, type Quran } from './quran';
import { segmentText, textOf, unmarkedCounts } from './segments';
import type { DorarRow, HisnRow, LoadedSource } from './sources';

export type Decisions = {
  confirmedWording: string[];
  confirmedMerges: [string, string][];
  rejectedMerges: [string, string][];
  distinctPairs: [string, string][];
  disputeDecisions: { itemId: string; dorarRow: string; decision: 'confirmed' | 'rejected' }[];
  confirmedVerses: Record<string, { surah: number; from: number; to: number }[]>;
  /** Items whose automatically detected verses were checked in review. */
  reviewedVerseItems: string[];
  /** Counts taken from brackets that are not count notes, by stored ID. */
  bracketCounts: Record<string, number[]>;
  /** Counts the owner set where the source has no bracket for one, by stored ID. 1 is one tap. */
  ownerCounts: Record<string, number>;
};

/**
 * The owner's sign-off of the review report, or null: the source hashes it was
 * given against, how many review items of each kind (as named by pendingReview)
 * were still open and accepted as they stand, and the hash of all that was
 * approved (approvalHash).
 */
export type SignOff = {
  hisnSha256: string;
  dorarSha256: string;
  acceptedOpenItems: Record<string, number>;
  approvedSha256: string;
} | null;

export type CollectionSources = Record<
  CollectionId,
  { dorarPages: number[]; hisnChapters: number[] }
>;

export type Annotation = { id: string; sha256: string; segments: Segment[] };

export type BuildInput = {
  hisn: LoadedSource<HisnRow>;
  dorar: LoadedSource<DorarRow>;
  quran: Quran;
  decisions: Decisions;
  collections: CollectionSources;
  /** Committed annotations by source ID. Missing ones are generated. */
  annotations: Map<string, Annotation>;
  hash: (text: string) => string;
  signOff: SignOff;
};

/** A removed zikr whose removal rests on grounds the report did not show at first. */
export type RemovedToRecheck = {
  itemId: string;
  /** Its own Dorar row cites al-Bukhari or Muslim and holds no weakness phrase. */
  ownRowCites: boolean;
  /** In every row that led to the removal, the phrase stands beside another passage. */
  phraseIsElsewhere: boolean;
};

export type Review = {
  dorarKinds: Record<string, number>;
  hisnMatches: Match[];
  inEvidence: { hisnId: string; dorarId: string }[];
  unconfirmedWording: ClassifiedDorarRow[];
  promotedByHisn: string[];
  dorarNearPairs: Pair[];
  crossNearPairs: Pair[];
  disputeProposals: (DisputeProposal & { decision: 'confirmed' | 'rejected' | 'pending' })[];
  /** Decisions in disputed.ts that no proposal stands behind any more. Any fails the build. */
  unmatchedDecisions: DisputeProposal[];
  /**
   * Stored azkar with both confirmed and rejected lines in disputed.ts. One
   * confirmed line removes the zikr, so the rejected ones would do nothing.
   * Any fails the build.
   */
  mixedDecisions: { id: string; lines: (DisputeProposal & { decision: string })[] }[];
  /**
   * IDs with recorded annotations that are neither stored nor removed by a
   * decision, with the zikr they are part of now, if any. Any fails the build.
   */
  vanished: { id: string; nowIn: string | null }[];
  removedToRecheck: RemovedToRecheck[];
  /** Stored azkar too short to be looked for in the grading notes. */
  tooShortToCheck: string[];
  /** The daily lists as they would be with no zikr removed, to show where a removed one belongs. */
  listsWithRemoved: Collection[];
  countDisagreements: { id: string; counts: { sourceId: string; count: number }[] }[];
  autoVerses: { id: string; refs: string }[];
  /** Pairs left separate because their counts differ. Listed so review can confirm. */
  sameWordingDifferentCounts: Pair[];
  unreadCounts: { id: string; note: string }[];
  /** What the source's brackets say for azkar not listed in bracket-counts.ts yet. */
  bracketCountsToApprove: Record<string, number[]>;
  /** Counts that differ from what the source's brackets say now. Any fails the build. */
  wrongBracketCounts: { id: string; listed: number[]; source: (number | null)[] }[];
  /** Numbers in brackets beside a count note that already gave the count. */
  extraNumbers: { id: string; note: string }[];
  /**
   * Azkar without a count whose own sentence, or only whose evidence, says how
   * often. It may speak of something else, so the owner decides.
   */
  possibleCounts: { id: string; where: 'text' | 'evidence' }[];
  /** Counts in owner-counts.ts that answer no open question any more. Any fails the build. */
  unmatchedOwnerCounts: string[];
  /** Brackets that say how often but are too long to be count notes. */
  longCountNotes: { id: string; words: number }[];
  incompleteEnglish: string[];
  missingReferences: string[];
  citedEarlier: string[];
  staleAnnotations: string[];
  newAnnotations: string[];
  merges: { canonical: string; members: string[] }[];
};

export type BuildResult = {
  bundle: AzkarBundle;
  review: Review;
  annotations: Annotation[];
  /** What a sign-off of this build records as approvedSha256. */
  approvedSha256: string;
};

const ITEM_KINDS = new Set(['wording', 'wording-unconfirmed', 'descriptive']);
// Verses attach when they make up most of the item, or half of a long item.
// A short verse phrase inside a supplication does not make it a recitation.
const VERSE_COVERAGE = 0.75;
const VERSE_COVERAGE_LONG = 0.5;
const VERSE_LONG_WORDS = 15;
// A lone short verse, such as the basmala, is not taken as a recitation.
const VERSE_MIN_WORDS = 6;
const CITED_EARLIER = normalizeArabic('تقدم تخريجه');

const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

class UnionFind {
  private parent = new Map<string, string>();
  find(x: string): string {
    let root = x;
    while (this.parent.has(root) && this.parent.get(root) !== root) root = this.parent.get(root)!;
    this.parent.set(x, root);
    return root;
  }
  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(rb, ra);
  }
}

/** The first readable count in a source string's count notes. */
function readCount(text: string, segments: Segment[]): number | null {
  for (const s of segments) {
    if (s.kind !== 'count') continue;
    const value = parseCount(text.slice(s.start, s.end));
    if (value !== null) return value;
  }
  return null;
}

/** An English translation that stops mid-sentence is kept but marked incomplete. */
export function looksComplete(english: string): boolean {
  return /[.!?)"'\]\u201D\u2019\u00BB]$/.test(english.trim());
}

export function sortIds(ids: string[]): string[] {
  const rank = (id: string): [number, number, number] => {
    const d = /^dorar-(\d+)$/.exec(id);
    if (d) return [0, Number(d[1]), 0];
    const h = /^hisn-(\d+)-(\d+)$/.exec(id)!;
    return [1, Number(h[1]), Number(h[2])];
  };
  return [...ids].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
}

export function buildBundle(input: BuildInput): BuildResult {
  const { decisions, quran } = input;
  const rejected = new Set(decisions.rejectedMerges.map(([a, b]) => pairKey(a, b)));
  const distinct = new Set(decisions.distinctPairs.map(([a, b]) => pairKey(a, b)));

  // 1. Prepare both sources.
  const dorarAll = classifyDorar(input.dorar.rows);
  const dorarCandidates = dorarAll.filter((r) => ITEM_KINDS.has(r.kind));
  const dorarById = new Map(dorarAll.map((r) => [r.id, r]));
  const hisn = input.hisn.rows.map((row) => {
    const segments = segmentText(row.arabic, { footnotes: false, label: false });
    return { row, segments, key: normalizeArabic(textOf(row.arabic, segments, 'wording')) };
  });
  const hisnById = new Map(hisn.map((h) => [h.row.id, h]));

  // 2. Match Hisn items to Dorar items.
  const hisnMatches = matchAll(
    hisn.map((h) => ({ id: h.row.id, key: h.key })),
    dorarCandidates.map((r) => ({ id: r.id, key: r.key })),
  );
  const autoMerge = (m: Match): boolean =>
    !!m.otherId &&
    !rejected.has(pairKey(m.id, m.otherId)) &&
    (m.kind === 'exact' || (m.kind === 'near' && m.mutual));

  // 3. Dorar rows included as azkar: confirmed by evidence, by review, or by a Hisn match.
  const confirmed = new Set(decisions.confirmedWording);
  const promotedByHisn = new Set(
    hisnMatches
      .filter(autoMerge)
      .map((m) => m.otherId!)
      .filter((id) => dorarById.get(id)?.kind !== 'wording'),
  );
  const dorarIncluded = dorarCandidates.filter(
    (r) => r.kind === 'wording' || confirmed.has(r.id) || promotedByHisn.has(r.id),
  );
  const includedIds = new Set(dorarIncluded.map((r) => r.id));

  // 4. Group source rows into stored azkar. The same wording with different
  // repetition counts stays separate: those are different azkar.
  const countOfRow = new Map<string, number | null>();
  for (const r of dorarIncluded) countOfRow.set(r.id, readCount(r.title, r.segments));
  for (const h of hisn) countOfRow.set(h.row.id, readCount(h.row.arabic, h.segments));
  const groups = new UnionFind();
  const groupCount = new Map<string, number>();
  const countsDiffer: Pair[] = [];
  const join = (a: string, b: string, dice: number): void => {
    const ra = groups.find(a);
    const rb = groups.find(b);
    if (ra === rb) return;
    const ca = groupCount.get(ra) ?? countOfRow.get(a) ?? null;
    const cb = groupCount.get(rb) ?? countOfRow.get(b) ?? null;
    if (ca !== null && cb !== null && ca !== cb) {
      countsDiffer.push({ a, b, dice });
      return;
    }
    groups.union(a, b);
    const count = ca ?? cb;
    if (count !== null) groupCount.set(groups.find(a), count);
  };
  const dorarDupes = duplicatePairs(dorarIncluded.map((r) => ({ id: r.id, key: r.key })));
  for (const p of dorarDupes.exact) if (!rejected.has(pairKey(p.a, p.b))) join(p.a, p.b, p.dice);
  const hisnDupes = duplicatePairs(hisn.map((h) => ({ id: h.row.id, key: h.key })));
  for (const p of hisnDupes.exact) if (!rejected.has(pairKey(p.a, p.b))) join(p.a, p.b, p.dice);
  for (const m of hisnMatches) {
    if (autoMerge(m) && includedIds.has(m.otherId!)) join(m.otherId!, m.id, m.dice);
  }
  for (const [a, b] of decisions.confirmedMerges) groups.union(a, b);

  const allIds = [...dorarIncluded.map((r) => r.id), ...hisn.map((h) => h.row.id)];
  const members = new Map<string, string[]>();
  for (const id of allIds) {
    const root = groups.find(id);
    members.set(root, [...(members.get(root) ?? []), id]);
  }
  const canonicalOf = new Map<string, string>();
  const groupList: string[][] = [];
  for (const list of members.values()) {
    const sorted = sortIds(list);
    groupList.push(sorted);
    for (const id of sorted) canonicalOf.set(id, sorted[0]!);
  }

  // 5. Disputes: proposals from Dorar's grading notes. A confirmed one removes the
  // stored zikr from the app (the stored azkar, the library and the daily lists),
  // with every source row merged into it, since those are the same wording.
  const proposals = [
    ...proposeDisputes(dorarAll, [
      ...dorarIncluded.map((r) => ({ id: r.id, key: r.key })),
      ...hisn.map((h) => ({ id: h.row.id, key: h.key })),
    ]),
    ...proposeOwnRow(
      dorarIncluded,
      hisn.map((h) => h.row),
    ),
  ];
  const decisionOf = (p: DisputeProposal): 'confirmed' | 'rejected' | 'pending' =>
    decisions.disputeDecisions.find((d) => d.itemId === p.itemId && d.dorarRow === p.dorarRow)
      ?.decision ?? 'pending';
  const decided = proposals.map((p) => ({ ...p, decision: decisionOf(p) }));
  const storedAs = (p: DisputeProposal): string => canonicalOf.get(p.itemId) ?? p.itemId;
  const disputedIds = new Set(decided.filter((p) => p.decision === 'confirmed').map(storedAs));
  // A zikr already removed on other grounds raises no question about its own row.
  const disputeProposals = decided.filter(
    (p) => p.itemId !== p.dorarRow || p.decision !== 'pending' || !disputedIds.has(storedAs(p)),
  );

  const mixedDecisions = [
    ...Map.groupBy(
      decided.filter((p) => p.decision !== 'pending'),
      storedAs,
    ),
  ]
    .filter(([, lines]) => new Set(lines.map((l) => l.decision)).size > 1)
    .map(([id, lines]) => ({ id, lines }));

  const keyOf = (id: string): string => (dorarById.get(id) ?? hisnById.get(id))!.key;
  const removedToRecheck = [
    ...Map.groupBy(
      disputeProposals.filter((p) => p.decision === 'confirmed'),
      (p) => p.itemId,
    ),
  ]
    .map(([itemId, grounds]): RemovedToRecheck => {
      const own = dorarById.get(itemId);
      const ownRowIsWeak = proposals.some((p) => p.itemId === itemId && p.dorarRow === itemId);
      return {
        itemId,
        ownRowCites: !!own && namesBukhariOrMuslim(own.references) && !ownRowIsWeak,
        phraseIsElsewhere: grounds.every(
          (p) =>
            p.dorarRow !== itemId &&
            phraseIsBesideQuote(dorarById.get(p.dorarRow)!, keyOf(itemId)) === false,
        ),
      };
    })
    .filter((r) => r.ownRowCites || r.phraseIsElsewhere);

  // 6. Build stored azkar.
  const review: Review = {
    dorarKinds: {},
    hisnMatches,
    inEvidence: [],
    unconfirmedWording: dorarCandidates.filter((r) => !includedIds.has(r.id)),
    promotedByHisn: [...promotedByHisn],
    dorarNearPairs: dorarDupes.near.filter((p) => !distinct.has(pairKey(p.a, p.b))),
    crossNearPairs: [],
    disputeProposals,
    unmatchedDecisions: decisions.disputeDecisions
      .filter((d) => !proposals.some((p) => p.itemId === d.itemId && p.dorarRow === d.dorarRow))
      .map(({ itemId, dorarRow }) => ({ itemId, dorarRow })),
    mixedDecisions,
    vanished: [...input.annotations.keys()]
      .filter((id) => canonicalOf.get(id) !== id)
      .map((id) => ({ id, nowIn: canonicalOf.get(id) ?? null }))
      .filter(({ nowIn }) => !nowIn || !disputedIds.has(nowIn)),
    removedToRecheck,
    tooShortToCheck: groupList
      .filter((g) => !disputedIds.has(g[0]!) && !g.some((id) => canBeChecked(keyOf(id))))
      .map((g) => g[0]!),
    listsWithRemoved: buildCollections(input, canonicalOf, new Set(), dorarIncluded),
    countDisagreements: [],
    autoVerses: [],
    sameWordingDifferentCounts: countsDiffer.filter((p) => !distinct.has(pairKey(p.a, p.b))),
    unreadCounts: [],
    bracketCountsToApprove: {},
    wrongBracketCounts: [],
    extraNumbers: [],
    possibleCounts: [],
    unmatchedOwnerCounts: [],
    longCountNotes: [],
    incompleteEnglish: [],
    missingReferences: [],
    citedEarlier: [],
    staleAnnotations: [],
    newAnnotations: [],
    merges: groupList.filter((g) => g.length > 1).map((g) => ({ canonical: g[0]!, members: g })),
  };
  for (const r of dorarAll) review.dorarKinds[r.kind] = (review.dorarKinds[r.kind] ?? 0) + 1;

  const verseIndex = indexByOpening(quran);
  const annotations: Annotation[] = [];
  const items: Zikr[] = [];
  const answeredCounts = new Set<string>();

  for (const group of groupList) {
    const id = group[0]!;
    if (disputedIds.has(id)) continue;
    const dorarRow = dorarById.get(id);
    const hisnItem = hisnById.get(id);
    const arabic = dorarRow ? dorarRow.title : hisnItem!.row.arabic;
    const key = dorarRow ? dorarRow.key : hisnItem!.key;

    // Annotations: committed ranges win when the source text still has the same hash.
    const hash = input.hash(arabic);
    const committed = input.annotations.get(id);
    let segments: Segment[];
    if (committed && committed.sha256 === hash) {
      segments = committed.segments;
    } else {
      if (committed) review.staleAnnotations.push(id);
      else review.newAnnotations.push(id);
      segments = dorarRow ? dorarRow.segments : hisnItem!.segments;
    }
    annotations.push({ id, sha256: hash, segments });

    // Counts: the displayed source's note first, the other source's as a cross-check.
    const countFrom = (text: string, segs: Segment[]): number | null => {
      const notes = segs.filter((s) => s.kind === 'count').map((s) => text.slice(s.start, s.end));
      for (const note of notes) {
        const value = parseCount(note);
        if (value === null) review.unreadCounts.push({ id, note });
        else return value;
      }
      return null;
    };
    const ownCount = countFrom(arabic, segments);
    const memberCounts = group
      .map((sourceId) => ({ sourceId, count: countOfRow.get(sourceId) ?? null }))
      .filter((m): m is { sourceId: string; count: number } => m.count !== null);
    if (new Set(memberCounts.map((m) => m.count)).size > 1) {
      review.countDisagreements.push({ id, counts: memberCounts });
    }
    // Numbers in brackets that are not count notes: only those listed by ID count.
    const marks = group.flatMap((member) =>
      unmarkedCounts(dorarById.get(member)?.title ?? hisnById.get(member)!.row.arabic).map((m) => ({
        ...m,
        member,
      })),
    );
    for (const m of marks) {
      if (m.kind === 'long') {
        review.longCountNotes.push({ id: m.member, words: normalizedWords(m.note).length });
      }
    }
    const noteCount = ownCount ?? memberCounts[0]?.count ?? null;
    const inBrackets = marks.filter((m) => m.member === id).map((m) => m.count);
    const listed = decisions.bracketCounts[id];
    let bracketCount: number | null = null;
    if (listed) {
      if (JSON.stringify(inBrackets) !== JSON.stringify(listed)) {
        review.wrongBracketCounts.push({ id, listed, source: inBrackets });
      }
      bracketCount = listed.reduce((sum, n) => sum + n, 0);
    } else {
      const notes = marks.map((m) => ({ id: m.member, note: m.note }));
      if (noteCount !== null) {
        review.extraNumbers.push(...notes);
      } else {
        review.unreadCounts.push(...notes);
        const numbers = inBrackets.filter((n) => n !== null);
        if (numbers.length > 0) review.bracketCountsToApprove[id] = numbers;
      }
    }
    if (noteCount === null && !listed && marks.length === 0) {
      const where = mentionsTimes(arabic)
        ? 'text'
        : dorarRow && mentionsTimes(dorarRow.text)
          ? 'evidence'
          : null;
      if (where && decisions.ownerCounts[id] !== undefined) answeredCounts.add(id);
      else if (where) review.possibleCounts.push({ id, where });
    }
    // One tap is what a zikr without a count asks for.
    const ownerCount =
      answeredCounts.has(id) && decisions.ownerCounts[id]! > 1 ? decisions.ownerCounts[id]! : null;
    const hisnMember = group.map((m) => hisnById.get(m)).find(Boolean);

    // English from Hisn, where it has one.
    const english = hisnMember?.row.english.trim()
      ? {
          text: hisnMember.row.english.trim(),
          sourceId: hisnMember.row.id,
          complete: looksComplete(hisnMember.row.english),
        }
      : null;
    if (english && !english.complete) review.incompleteEnglish.push(english.sourceId);

    // References from every member row.
    const references: Zikr['references'] = [];
    for (const member of group) {
      const d = dorarById.get(member);
      if (d && d.references.trim())
        references.push({ source: 'dorar', sourceId: member, text: d.references });
      const h = hisnById.get(member);
      if (h && h.row.reference.trim())
        references.push({ source: 'hisn', sourceId: member, text: h.row.reference });
      if (d && normalizeArabic(d.references) === CITED_EARLIER) review.citedEarlier.push(member);
    }
    if (references.length === 0) review.missingReferences.push(id);

    // Verses: complete verses quoted in the item, or ranges confirmed in review.
    const verses: Zikr['verses'] = [];
    const manual = decisions.confirmedVerses[id];
    if (manual) {
      for (const range of manual) {
        for (let ayah = range.from; ayah <= range.to; ayah++) {
          const text = quran.uthmani.get(verseKey({ surah: range.surah, ayah }));
          if (!text) throw new Error(`${id}: verse ${range.surah}:${ayah} does not exist`);
          verses.push({ surah: range.surah, ayah, text });
        }
      }
    } else {
      const runs = findVerseRuns(key, quran, verseIndex);
      const covered = runs.reduce((sum, r) => sum + r.endWord - r.startWord, 0);
      const share = key === '' ? 0 : covered / key.split(' ').length;
      const attach =
        covered >= VERSE_MIN_WORDS &&
        (share >= VERSE_COVERAGE || (share >= VERSE_COVERAGE_LONG && covered >= VERSE_LONG_WORDS));
      if (attach) {
        for (const ref of runs.flatMap((r) => r.refs)) {
          verses.push({ ...ref, text: quran.uthmani.get(verseKey(ref))! });
        }
        if (!decisions.reviewedVerseItems.includes(id)) {
          review.autoVerses.push({ id, refs: verses.map((v) => verseKey(v)).join(', ') });
        }
      }
    }

    items.push({
      id,
      arabic,
      arabicSource: dorarRow ? 'dorar' : 'hisn',
      segments,
      count: bracketCount ?? noteCount ?? ownerCount,
      english,
      evidence: dorarRow?.text.trim() ? dorarRow.text : null,
      references,
      sourceIds: group,
      verses,
      sourceUrl: dorarRow?.sourceUrl || null,
    });
  }

  const storedIds = new Set(items.map((i) => i.id));
  for (const [id, listed] of Object.entries(decisions.bracketCounts)) {
    if (!storedIds.has(id)) review.wrongBracketCounts.push({ id, listed, source: [] });
  }

  review.unmatchedOwnerCounts = Object.keys(decisions.ownerCounts).filter(
    (id) => !answeredCounts.has(id),
  );

  // 7. Hisn items found only inside Dorar's evidence text, for review.
  const evidenceIndex = dorarAll
    .filter((r) => r.kind !== 'out-of-scope')
    .map((r) => ({ id: r.id, text: normalizeArabic(r.text) }));
  for (const m of hisnMatches) {
    if (m.kind !== 'none') continue;
    const key = hisnById.get(m.id)!.key;
    if (key.split(' ').length < 3) continue;
    const hit = evidenceIndex.find((e) => e.text.includes(key));
    if (hit) review.inEvidence.push({ hisnId: m.id, dorarId: hit.id });
  }

  // 8. Remaining near pairs across stored items, for the duplicate review.
  const storedKeys = items.map((i) => ({
    id: i.id,
    key: normalizeArabic(textOf(i.arabic, i.segments, 'wording')),
  }));
  const storedPairs = duplicatePairs(storedKeys);
  review.crossNearPairs = storedPairs.near.filter((p) => !distinct.has(pairKey(p.a, p.b)));
  const countById = new Map(items.map((i) => [i.id, i.count]));
  const membersOf = new Map(items.map((i) => [i.id, i.sourceIds]));
  const decidedApart = (a: string, b: string): boolean =>
    membersOf
      .get(a)!
      .some((x) =>
        membersOf.get(b)!.some((y) => rejected.has(pairKey(x, y)) || distinct.has(pairKey(x, y))),
      );
  review.crossNearPairs = review.crossNearPairs.filter((p) => !decidedApart(p.a, p.b));
  const sameWording = storedPairs.exact.filter(
    (p) => countById.get(p.a) === countById.get(p.b) && !decidedApart(p.a, p.b),
  );
  if (sameWording.length > 0) {
    throw new Error(
      `Stored azkar share the same wording and count: ${sameWording.map((p) => `${p.a}=${p.b}`).join(', ')}`,
    );
  }

  const content = {
    sources: [
      { name: 'hisn' as const, file: input.hisn.file, sha256: input.hisn.sha256 },
      { name: 'dorar' as const, file: input.dorar.file, sha256: input.dorar.sha256 },
    ],
    quran: { file: quran.file, sha256: quran.sha256 },
    items,
    collections: buildCollections(input, canonicalOf, disputedIds, dorarIncluded),
    library: buildLibrary(
      dorarIncluded,
      hisn.map((h) => h.row),
      canonicalOf,
      disputedIds,
    ),
  };
  const approvedSha256 = approvalHash(content, review, input.hash);
  return {
    bundle: {
      schemaVersion: 1,
      placeholder: false,
      signedOff: isSignedOff(input, review, approvedSha256),
      inputsSha256: null,
      bundleSha256: null,
      ...content,
    },
    review,
    annotations: sortIds(annotations.map((a) => a.id)).map((id) =>
      annotations.find((a) => a.id === id)!,
    ),
    approvedSha256,
  };
}

/**
 * True while the sign-off matches both sources, no kind of review item has more
 * open than the owner accepted, and the content is the one the owner approved.
 */
function isSignedOff(input: BuildInput, review: Review, approvedSha256: string): boolean {
  const signOff = input.signOff;
  if (!signOff) return false;
  if (signOff.hisnSha256 !== input.hisn.sha256 || signOff.dorarSha256 !== input.dorar.sha256)
    return false;
  if (signOff.approvedSha256 !== approvedSha256) return false;
  return Object.entries(pendingReview(review)).every(
    ([kind, open]) => open <= (signOff.acceptedOpenItems[kind] ?? 0),
  );
}

function buildCollections(
  input: BuildInput,
  canonicalOf: Map<string, string>,
  disputed: Set<string>,
  dorarIncluded: ClassifiedDorarRow[],
): Collection[] {
  return (Object.keys(input.collections) as CollectionId[]).map((id) => {
    const { dorarPages, hisnChapters } = input.collections[id];
    const ordered: string[] = [];
    const add = (sourceId: string) => {
      const canonical = canonicalOf.get(sourceId);
      if (canonical && !disputed.has(canonical) && !ordered.includes(canonical))
        ordered.push(canonical);
    };
    for (const page of dorarPages) {
      for (const row of dorarIncluded.filter((r) => r.pageId === page)) add(row.id);
    }
    for (const chapter of hisnChapters) {
      for (const row of input.hisn.rows.filter((r) => r.chapter === chapter)) add(row.id);
    }
    return { id, itemIds: ordered };
  });
}

function buildLibrary(
  dorarIncluded: ClassifiedDorarRow[],
  hisnRows: HisnRow[],
  canonicalOf: Map<string, string>,
  removed: Set<string>,
): LibraryNode[] {
  const node = (id: string, title: string): LibraryNode => ({
    id,
    title,
    itemIds: [],
    children: [],
  });
  const pushUnique = (list: string[], id: string) => {
    if (!removed.has(id) && !list.includes(id)) list.push(id);
  };

  const dorarRoot = node('dorar', 'dorar');
  for (const row of dorarIncluded) {
    let chapter = dorarRoot.children.find((c) => c.id === `dorar-ch-${row.chapterOrdinal}`);
    if (!chapter) {
      chapter = node(`dorar-ch-${row.chapterOrdinal}`, row.chapter);
      dorarRoot.children.push(chapter);
    }
    const sectionTitle = row.section || row.chapter;
    let section = chapter.children.find((c) => c.title === sectionTitle);
    if (!section) {
      section = node(`${chapter.id}-s${chapter.children.length + 1}`, sectionTitle);
      chapter.children.push(section);
    }
    let page = section.children.find((c) => c.id === `dorar-page-${row.pageId}`);
    if (!page) {
      page = node(`dorar-page-${row.pageId}`, row.topic || row.subsection || sectionTitle);
      section.children.push(page);
    }
    pushUnique(page.itemIds, canonicalOf.get(row.id)!);
  }

  const hisnRoot = node('hisn', 'hisn');
  for (const row of hisnRows) {
    let chapter = hisnRoot.children.find((c) => c.id === `hisn-ch-${row.chapter}`);
    if (!chapter) {
      chapter = node(`hisn-ch-${row.chapter}`, row.chapterArabic || row.chapterEnglish);
      hisnRoot.children.push(chapter);
    }
    pushUnique(chapter.itemIds, canonicalOf.get(row.id)!);
  }
  // A section whose azkar were all removed is dropped with them.
  const prune = (nodes: LibraryNode[]): LibraryNode[] =>
    nodes
      .map((n) => ({ ...n, children: prune(n.children) }))
      .filter((n) => n.itemIds.length > 0 || n.children.length > 0);
  return [dorarRoot, hisnRoot].map((root) => ({ ...root, children: prune(root.children) }));
}
