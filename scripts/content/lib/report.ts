import type { AzkarBundle } from '../../../src/features/azkar/domain/schema';
import type { Review } from './merge';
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

/**
 * The review report. It quotes source text, so it is written to the private
 * content repo only, never to the app repo.
 */
export function renderReport(
  bundle: AzkarBundle,
  review: Review,
  lookup: Lookup,
  when: string,
): string {
  const out: string[] = [];
  const line = (s = '') => out.push(s);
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
  line('in `disputed.ts`. Confirmed items leave the daily lists and stay in the library.');
  line();
  for (const p of review.disputeProposals) {
    line(`- **${p.decision}** ${where(p.itemId, lookup)} quoted by ${where(p.dorarRow, lookup)}`);
    line(`  - zikr: ${textOf(p.itemId, lookup)}`);
    line(`  - grading row: ${excerpt(lookup.dorar.get(p.dorarRow)?.references ?? '')}`);
  }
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
  return out.join('\n');
}
