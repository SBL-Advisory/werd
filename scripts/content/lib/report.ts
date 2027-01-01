import type { AzkarBundle } from '../../../src/features/azkar/domain/schema';
import {
  MIN_WORDS,
  namesBukhariOrMuslim,
  passagesOf,
  quotingPassages,
  type DisputeProposal,
  type Passage,
} from './disputes';
import type { Review } from './merge';
import { normalizeArabic } from './normalize';
import { segmentText, textOf as partOf } from './segments';
import type { DorarRow, HisnRow } from './sources';
import { pendingReview } from './validate';

type Lookup = { hisn: Map<string, HisnRow>; dorar: Map<string, DorarRow> };

const EXCERPT = 160;

function excerpt(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > EXCERPT ? `${flat.slice(0, EXCERPT)}...` : flat;
}

function textOf(id: string, lookup: Lookup): string {
  const d = lookup.dorar.get(id);
  if (d) return excerpt(d.title || d.topic);
  const h = lookup.hisn.get(id);
  return h ? excerpt(h.arabic) : '(unknown)';
}

function where(id: string, lookup: Lookup): string {
  const d = lookup.dorar.get(id);
  if (d) return `[${id}](${d.sourceUrl})`;
  const h = lookup.hisn.get(id);
  return h ? `${id} (Hisn #${h.sourceNumber}, ${h.chapterEnglish})` : id;
}

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** A zikr's whole text, with nothing cut. */
function fullText(id: string, lookup: Lookup): string {
  return flat(lookup.dorar.get(id)?.title ?? lookup.hisn.get(id)?.arabic ?? '(unknown)');
}

function ownReference(id: string, lookup: Lookup): string {
  return flat(lookup.dorar.get(id)?.references ?? lookup.hisn.get(id)?.reference ?? '');
}

/** The words a zikr is matched by, as the pipeline reads them. */
function keyOf(id: string, lookup: Lookup): string {
  const d = lookup.dorar.get(id);
  const text = d ? d.title : (lookup.hisn.get(id)?.arabic ?? '');
  return normalizeArabic(
    partOf(text, segmentText(text, { footnotes: !!d, label: !!d }), 'wording'),
  );
}

/** One accusing row: the passage that quotes the zikr, and the one that holds the weakness phrase. */
function groundsLines(p: DisputeProposal, lookup: Lookup): string[] {
  const row = lookup.dorar.get(p.dorarRow);
  const passages = row ? passagesOf(row) : [];
  const own = p.itemId === p.dorarRow;
  const quoting = own ? [] : quotingPassages(passages, keyOf(p.itemId, lookup));
  const show = (x: Passage) =>
    `${flat(x.text)} | footnote: ${flat(x.footnotes.join(' ')) || 'none'}`;
  const weak = passages.map((x, i) => ({ x, i })).filter(({ x }) => x.weak);

  if (own && !row) return ['  - its own Hisn reference holds the phrase, see above'];
  if (own) {
    return [
      `  - its own row holds the phrase in ${weak.length} of ${passages.length} passages`,
      ...weak.map(({ x }) => `    - ${show(x)}`),
    ];
  }
  const beside = quoting.some((i) => passages[i]!.weak);
  const verdict =
    quoting.length === 0
      ? "the row quotes it in its title only: read the row's footnotes"
      : beside
        ? 'the weakness phrase stands beside the quoted words'
        : '**the weakness phrase stands beside ANOTHER passage, not the quoted words**';
  return [
    `  - named by ${where(p.dorarRow, lookup)}: ${verdict}`,
    ...quoting.map((i) => `    - quoted here: ${show(passages[i]!)}`),
    ...weak
      .filter(({ i }) => !quoting.includes(i))
      .map(({ x }) => `    - the phrase is here: ${show(x)}`),
  ];
}

/**
 * The review report. It quotes source text, so it is written to the private
 * content repo only, never to the app repo.
 */
export function renderReport(
  bundle: AzkarBundle,
  review: Review,
  lookup: Lookup,
  when: string,
  approvedSha256: string,
  bracketCounts: Record<string, number[]>,
  ownerCounts: Record<string, number>,
): string {
  const out: string[] = [];
  const line = (s = ''): void => void out.push(s);
  const pending = pendingReview(review);

  line('# Werd content review report');
  line();
  line(`Generated ${when}. Regenerate with \`npm run content:build\` in the app repo.`);
  line();
  line(
    'Each section lists what the pipeline could not decide alone. Record decisions in the app repo,',
  );
  line(
    'in `src/content/merge-decisions.ts`, `disputed.ts` and `verses.ts` (IDs only), then rebuild.',
  );
  line();
  renderDecideFirst(line, review, lookup);
  line('## Summary');
  line();
  line(`- Stored azkar: ${bundle.items.length}`);
  line(`- Merged groups (one stored copy for several source rows): ${review.merges.length}`);
  for (const c of bundle.collections) line(`- Daily list \`${c.id}\`: ${c.itemIds.length} azkar`);
  line(
    `- Dorar rows by kind: ${Object.entries(review.dorarKinds)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}`,
  );
  const kinds = new Map<string, number>();
  for (const m of review.hisnMatches) kinds.set(m.kind, (kinds.get(m.kind) ?? 0) + 1);
  line(`- Hisn items matched to Dorar: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}`);
  line(
    `- Hisn items with no match whose wording appears in Dorar's evidence: ${review.inEvidence.length}`,
  );
  line();
  line('### Open before release');
  line();
  line('| Item | Open |');
  line('|---|---|');
  for (const [k, n] of Object.entries(pending)) line(`| ${k} | ${n} |`);
  line();

  line('## 1. Dispute proposals');
  line();
  line(
    'A Dorar row that names a narration weak or not authentic quotes this zikr. Confirm or reject each',
  );
  line(
    'in `disputed.ts`. Confirmed items are removed from the app. A zikr marked CITES names al-Bukhari',
  );
  line('or Muslim in its own references.');
  line();
  for (const p of review.disputeProposals.filter((x) => x.itemId !== x.dorarRow)) {
    const reference = ownReference(p.itemId, lookup);
    const cites = namesBukhariOrMuslim(reference) ? ' **CITES**' : '';
    line(`- **${p.decision}**${cites} ${where(p.itemId, lookup)}`);
    line(`  - zikr: ${textOf(p.itemId, lookup)}`);
    line(`  - its own references: ${reference || 'none'}`);
    for (const l of groundsLines(p, lookup)) line(l);
  }
  line();
  line('### Azkar never checked');
  line();
  const daily = new Set(bundle.collections.flatMap((c) => c.itemIds));
  const short = review.tooShortToCheck;
  line(
    `${short.length} of ${bundle.items.length} azkar have fewer than ${MIN_WORDS} words, too few to look for in the grading`,
  );
  line(
    `notes: such short words recur everywhere. ${short.filter((id) => daily.has(id)).length} of them are in a daily list (marked).`,
  );
  line();
  for (const id of short) line(`- ${where(id, lookup)}${daily.has(id) ? ' **daily list**' : ''}`);
  line();

  line('## 2. Hisn items that need a merge decision');
  line();
  line(
    'Containment, uncertain and one-sided near matches. Add a pair to `CONFIRMED_MERGES` to store them',
  );
  line('as one zikr, or to `REJECTED_MERGES` to keep them apart.');
  line();
  for (const m of review.hisnMatches) {
    if (!(m.kind === 'containment' || m.kind === 'uncertain' || (m.kind === 'near' && !m.mutual)))
      continue;
    line(
      `- **${m.kind}** (dice ${m.dice.toFixed(2)}, containment ${m.containment.toFixed(2)}): ${where(m.id, lookup)} and ${where(m.otherId!, lookup)}`,
    );
    line(`  - Hisn: ${textOf(m.id, lookup)}`);
    line(`  - Dorar: ${textOf(m.otherId!, lookup)}`);
  }
  line();

  line('## 3. Hisn items with no match in Dorar titles but found in Dorar evidence');
  line();
  for (const e of review.inEvidence)
    line(`- ${where(e.hisnId, lookup)} appears in the evidence of ${where(e.dorarId, lookup)}`);
  line();

  line('## 4. Near-duplicate pairs');
  line();
  line(
    'Close wordings stored separately. If they are distinct on purpose (for example morning and evening',
  );
  line('forms), add the pair to `DISTINCT_PAIRS`. Otherwise add it to `CONFIRMED_MERGES`.');
  line();
  for (const p of review.crossNearPairs) {
    line(`- dice ${p.dice.toFixed(2)}: ${where(p.a, lookup)} / ${where(p.b, lookup)}`);
    line(`  - ${textOf(p.a, lookup)}`);
    line(`  - ${textOf(p.b, lookup)}`);
  }
  line();

  line('## 5. Dorar rows not confirmed as wording');
  line();
  line(
    "The opening words are not quoted in the row's own evidence, or the title names what to recite.",
  );
  line(
    'Add real azkar to `CONFIRMED_WORDING`; for named recitations add verse ranges to `verses.ts`.',
  );
  line();
  for (const r of review.unconfirmedWording)
    line(`- ${r.kind}: ${where(r.id, lookup)}: ${excerpt(r.title)}`);
  line();

  line('## 6. Counts');
  line();
  for (const c of review.countDisagreements)
    line(`- ${where(c.id, lookup)}: ${c.counts.map((m) => `${m.sourceId} ${m.count}`).join(', ')}`);
  for (const u of review.unreadCounts) line(`- could not read ${where(u.id, lookup)}: ${u.note}`);
  line();
  line('Same wording, different counts, kept as separate azkar:');
  for (const p of review.sameWordingDifferentCounts)
    line(`- ${where(p.a, lookup)} / ${where(p.b, lookup)}`);
  line();
  line(
    'Counts taken from brackets that are not count notes (`src/content/bracket-counts.ts`). The',
  );
  line('counter asks for the sum, and the brackets stay in the text:');
  for (const [id, numbers] of Object.entries(bracketCounts)) {
    const count = bundle.items.find((i) => i.id === id)?.count;
    line(`- ${where(id, lookup)}: ${numbers.join(' + ')}, the counter asks for ${count}`);
    line(`  - ${fullText(id, lookup)}`);
  }
  line();
  line('Counts set by the owner (`src/content/owner-counts.ts`), where the source has no bracket:');
  for (const [id, count] of Object.entries(ownerCounts)) {
    line(`- ${where(id, lookup)}: ${count === 1 ? 'one tap' : count}`);
    line(`  - ${fullText(id, lookup)}`);
  }
  line();
  line('Brackets that say how often but are too long to be a count note, shown as wording:');
  for (const n of review.longCountNotes) line(`- ${where(n.id, lookup)}: ${n.words} words`);
  line();
  const listPossible = (place: 'text' | 'evidence') => {
    for (const { id } of review.possibleCounts.filter((c) => c.where === place)) {
      line(`- ${where(id, lookup)}${daily.has(id) ? ' **daily list**' : ''}`);
      line(`  - ${fullText(id, lookup)}`);
      if (place === 'evidence') line(`  - evidence: ${flat(lookup.dorar.get(id)?.text ?? '')}`);
    }
    line();
  };
  line(
    '**To decide:** azkar whose own sentence says how often, while the counter asks for one tap. The',
  );
  line(
    'source gives no bracket to take a count from. Put the number the owner chose in `owner-counts.ts`, or 1:',
  );
  listPossible('text');
  line(
    '**To decide:** azkar where only the evidence says how often. It may speak of something else:',
  );
  listPossible('evidence');
  line('A number in a bracket beside a count note. The counter follows the count note only:');
  for (const n of review.extraNumbers) line(`- ${where(n.id, lookup)}: ${fullText(n.id, lookup)}`);
  line();

  line('## 7. Verses detected automatically');
  line();
  line('These items quote complete verses, so the app shows the Tanzil text for them. Check each');
  line('mapping and add the item ID to `REVIEWED_VERSE_ITEMS` in `verses.ts`.');
  line();
  for (const v of review.autoVerses) line(`- ${where(v.id, lookup)}: ${v.refs}`);
  line();

  line('## 8. References');
  line();
  line(
    '"Cited earlier" rows: the citation is given on an earlier row and must be found and confirmed.',
  );
  for (const id of review.citedEarlier) line(`- ${where(id, lookup)}`);
  line();
  line('Items without any reference:');
  for (const id of review.missingReferences) line(`- ${where(id, lookup)}`);
  line();

  line('## 9. English translations marked incomplete');
  line();
  for (const id of review.incompleteEnglish)
    line(`- ${where(id, lookup)}: ${excerpt(lookup.hisn.get(id)?.english ?? '')}`);
  line();

  line('## 10. Merged groups');
  line();
  for (const g of review.merges) line(`- ${g.members.map((m) => where(m, lookup)).join(' + ')}`);
  line();

  line('## 11. Sign-off');
  line();
  if (bundle.signedOff) {
    line('This content is signed off.');
  } else {
    line(
      'Not signed off. When everything above is decided or accepted as it stands, the owner puts',
    );
    line(
      'these lines in `src/content/sign-off.ts` in place of `export const SIGN_OFF: SignOff = ...;`',
    );
    line('and runs `npm run content:release-check`:');
    line();
    line('```ts');
    line(signOffLines(bundle, pending, approvedSha256));
    line('```');
  }
  line();
  return out.join('\n');
}

/** What src/content/sign-off.ts holds once this build is approved. */
function signOffLines(
  bundle: AzkarBundle,
  pending: Record<string, number>,
  approvedSha256: string,
): string {
  const sourceHash = (name: string) => bundle.sources.find((s) => s.name === name)?.sha256 ?? '';
  return [
    'export const SIGN_OFF: SignOff = {',
    `  hisnSha256: '${sourceHash('hisn')}',`,
    `  dorarSha256: '${sourceHash('dorar')}',`,
    '  acceptedOpenItems: {',
    ...Object.entries(pending).map(([kind, n]) => `    '${kind}': ${n},`),
    '  },',
    `  approvedSha256: '${approvedSha256}',`,
    '};',
  ].join('\n');
}

/** The azkar whose removal or stay rests on grounds the owner has not seen yet. */
function renderDecideFirst(line: (s?: string) => void, review: Review, lookup: Lookup): void {
  const { removedToRecheck: recheck, disputeProposals: proposals } = review;
  const membersOf = (id: string) =>
    review.merges.find((g) => g.members.includes(id))?.members ?? [id];
  const inLists = (id: string) =>
    review.listsWithRemoved
      .filter((c) => membersOf(id).some((m) => c.itemIds.includes(m)))
      .map((c) => c.id)
      .join(', ') || 'none';

  const entry = (id: string) => {
    const members = membersOf(id);
    const others = members.filter((m) => m !== id);
    line(`#### ${id}`);
    line();
    line(
      `- ${where(id, lookup)}${others.length > 0 ? `, stored as one with ${others.join(', ')}` : ''}`,
    );
    line(`  - zikr: ${fullText(id, lookup)}`);
    line(`  - its own references: ${ownReference(id, lookup) || 'none'}`);
    line(`  - daily lists it belongs to: ${inLists(id)}`);
    for (const p of proposals.filter((x) => x.itemId === id)) {
      for (const l of groundsLines(p, lookup)) line(l);
    }
    // Every row merged into the zikr removes it, so all of their decisions matter.
    const lines = proposals.filter((p) => members.includes(p.itemId));
    line(`  - its lines in \`disputed.ts\`:`);
    for (const p of lines) line(`    - \`${p.itemId}\` / \`${p.dorarRow}\`: ${p.decision}`);
    line();
  };

  line('## 0. Decide these first');
  line();
  line(
    'Nothing here is a judgement of a narration. The pipeline only compares words, and these are the',
  );
  line(
    'places where its reason for removing or keeping a zikr is weak. In `disputed.ts`, `confirmed`',
  );
  line(
    'removes the zikr and `rejected` keeps it in the app. To bring a removed zikr back, set ALL of its',
  );
  line('lines to `rejected`. To keep it removed, change nothing: the sign-off then accepts it.');
  line();

  const cited = recheck.filter((r) => r.ownRowCites);
  line(
    `### 0.1 Removed, although their own Dorar row cites al-Bukhari or Muslim (${cited.length})`,
  );
  line();
  line(
    'Their own row holds no weakness phrase. Another row that quotes the same words led to the removal.',
  );
  line();
  for (const r of cited) entry(r.itemId);

  const elsewhere = recheck.filter((r) => r.phraseIsElsewhere && !r.ownRowCites);
  line(
    `### 0.2 Removed, although the weakness phrase stands beside another passage (${elsewhere.length})`,
  );
  line();
  for (const r of elsewhere) entry(r.itemId);

  const own = proposals.filter((p) => p.itemId === p.dorarRow);
  line(`### 0.3 In the app, although their own row holds a weakness phrase (${own.length})`);
  line();
  line(
    'The phrase may be about another narration that the row also names. Add a line to `disputed.ts`',
  );
  line("for each, with the zikr's own ID in both places (`itemId` and `dorarRow`).");
  line();
  for (const p of own) entry(p.itemId);

  const shown = new Set(recheck.map((r) => r.itemId));
  const hisnCites = [
    ...new Set(proposals.filter((p) => p.decision === 'confirmed').map((p) => p.itemId)),
  ].filter(
    (id) => lookup.hisn.has(id) && !shown.has(id) && namesBukhariOrMuslim(ownReference(id, lookup)),
  );
  line(
    `### 0.4 Removed, and their own Hisn reference names al-Bukhari or Muslim (${hisnCites.length})`,
  );
  line();
  line(
    'The weakness phrase stands beside the quoted words, so these are for comparison only. They are',
  );
  line('not counted as open. The reference may mean another book of the same author.');
  line();
  for (const id of hisnCites) entry(id);
}
