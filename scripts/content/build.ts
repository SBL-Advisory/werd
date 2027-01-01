// npm run content:build - builds the Azkar bundle from the private sources.
//   --write-annotations  record ranges for new items in src/content/annotations.json, and new
//                        Hisn rows in src/content/hisn-ids.json
//   --accept-changed=<id,id>  re-annotate items whose source text changed, after
//                        reviewing the change (implies --write-annotations); also accepts
//                        that a zikr left the app without a decision
//   --release            fail unless the owner signed off exactly this content
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { bundleHash, contentInputsHash } from '../../app.config';
import { BRACKET_COUNTS } from '../../src/content/bracket-counts';
import { COLLECTION_SOURCES } from '../../src/content/collections';
import { DISPUTE_DECISIONS } from '../../src/content/disputed';
import {
  CONFIRMED_MERGES,
  CONFIRMED_WORDING,
  DISTINCT_PAIRS,
  REJECTED_MERGES,
} from '../../src/content/merge-decisions';
import { OWNER_COUNTS } from '../../src/content/owner-counts';
import { SIGN_OFF } from '../../src/content/sign-off';
import { CONFIRMED_VERSES, REVIEWED_VERSE_ITEMS } from '../../src/content/verses';
import { readAnnotations, writeAnnotations } from './lib/annotations';
import { checkHisnIds, readHisnIds, writeHisnIds } from './lib/hisn-ids';
import { buildBundle, sortIds } from './lib/merge';
import { BUNDLE_PATH, GENERATED_DIR, reportPath } from './lib/paths';
import { loadQuran } from './lib/quran';
import { renderReport } from './lib/report';
import { loadDorar, loadHisn, sha256 } from './lib/sources';
import { pendingReview, shippingErrors, validateBundle, withoutEnglish } from './lib/validate';

const argv = process.argv.slice(2);
const args = new Set(argv);
const accepted = new Set(
  argv
    .filter((a) => a.startsWith('--accept-changed='))
    .flatMap((a) => a.slice('--accept-changed='.length).split(','))
    .filter(Boolean),
);
const mayWrite = args.has('--write-annotations') || accepted.size > 0;
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const committedAnnotations = readAnnotations();
for (const id of accepted) committedAnnotations.delete(id);
const hisn = loadHisn();
const dorar = loadDorar();
const quran = loadQuran();

// First of all: an ID that now means another zikr would make every check below,
// and every favourite saved on a phone, speak of the wrong text.
const recordedIds = readHisnIds();
const ids = checkHisnIds(hisn.rows, hisn.retired, recordedIds, sha256);
if (ids.moved.length > 0 || ids.missing.length > 0) {
  fail(
    'Hisn IDs would change their meaning, and favourites saved on phones would point to other azkar.\n' +
      `  texts now under another ID: ${ids.moved.map((m) => `${m.from} -> ${m.to}`).join(', ') || 'none'}\n` +
      `  IDs without a row: ${ids.missing.join(', ') || 'none'}\n` +
      'Put a new row at the end of its chapter, and take a row out by emptying its Arabic cell, not by\n' +
      'deleting it. See "Changing the sources" in docs/CONTENT_SOURCES.md. No option skips this check.',
  );
}
const unreviewedIds = ids.changed.filter((id) => !accepted.has(id));
if (unreviewedIds.length > 0) {
  fail(
    `Source text changed for ${unreviewedIds.length} Hisn rows (${unreviewedIds.join(',')}). ` +
      'Review the change in the content repo: the row must still hold the same zikr. Then run ' +
      'npm run content:build -- --accept-changed=<ids>, and commit what it writes in src/content.',
  );
}
if (ids.added.length > 0 && !mayWrite) {
  fail(
    `${ids.added.length} Hisn rows have no recorded ID (${ids.added.slice(0, 20).join(',')}). ` +
      'Run npm run content:build -- --write-annotations and commit src/content/hisn-ids.json.',
  );
}

const { bundle, review, annotations, approvedSha256 } = buildBundle({
  hisn,
  dorar,
  quran,
  decisions: {
    confirmedWording: CONFIRMED_WORDING,
    confirmedMerges: CONFIRMED_MERGES,
    rejectedMerges: REJECTED_MERGES,
    distinctPairs: DISTINCT_PAIRS,
    disputeDecisions: DISPUTE_DECISIONS,
    confirmedVerses: CONFIRMED_VERSES,
    reviewedVerseItems: REVIEWED_VERSE_ITEMS,
    bracketCounts: BRACKET_COUNTS,
    ownerCounts: OWNER_COUNTS,
  },
  collections: COLLECTION_SOURCES,
  annotations: committedAnnotations,
  hash: sha256,
  signOff: SIGN_OFF,
});

if (review.unmatchedDecisions.length > 0) {
  fail(
    `${review.unmatchedDecisions.length} decisions in src/content/disputed.ts match no proposal, so ` +
      'azkar the owner decided on would come back or stay without a word:\n  ' +
      review.unmatchedDecisions.map((d) => `${d.itemId} / ${d.dorarRow}`).join('\n  ') +
      '\nFind out what changed in the sources or the pipeline before touching the decision.',
  );
}
if (review.mixedDecisions.length > 0) {
  fail(
    'src/content/disputed.ts both removes and keeps the same zikr. One confirmed line is enough to\n' +
      'remove it, so set all of its lines to the same decision:\n  ' +
      review.mixedDecisions
        .flatMap(({ id, lines }) =>
          lines.map((l) => `${id}: ${l.itemId} / ${l.dorarRow} is ${l.decision}`),
        )
        .join('\n  '),
  );
}
if (review.vanished.length > 0) {
  fail(
    'Azkar the app had are gone, though no decision removed them, and favourites that name them would be lost:\n  ' +
      review.vanished
        .map((v) => `${v.id}: ${v.nowIn ? `now part of ${v.nowIn}` : 'no longer an included row'}`)
        .join('\n  ') +
      '\nIf that is wanted, run npm run content:build -- --accept-changed=<ids> and commit src/content/annotations.json.',
  );
}
if (review.wrongBracketCounts.length > 0) {
  fail(
    'src/content/bracket-counts.ts disagrees with the brackets in the source (no numbers: the ID is not ' +
      'a stored zikr with such a bracket):\n  ' +
      review.wrongBracketCounts
        .map(
          (c) =>
            `'${c.id}' lists [${c.listed.join(', ')}], the source says [${c.source.join(', ')}]`,
        )
        .join('\n  '),
  );
}
if (review.unmatchedOwnerCounts.length > 0) {
  fail(
    'src/content/owner-counts.ts sets a count for azkar that are not in the app, get their count from the\n' +
      'source, or no longer say how often:\n  ' +
      review.unmatchedOwnerCounts.join('\n  ') +
      '\nFind out what changed in the sources or the decisions before touching the count.',
  );
}
if (review.staleAnnotations.length > 0) {
  fail(
    `Source text changed for ${review.staleAnnotations.length} annotated items ` +
      `(${review.staleAnnotations.join(',')}). Review the change in the content repo, then run ` +
      `npm run content:build -- --accept-changed=<ids> and commit src/content/annotations.json.`,
  );
}
if (review.newAnnotations.length > 0 && !mayWrite) {
  fail(
    `${review.newAnnotations.length} items have no committed annotations. ` +
      'Run npm run content:build -- --write-annotations and commit src/content/annotations.json.',
  );
}
if (mayWrite) {
  // A removed zikr keeps its recorded ranges, for the day a decision brings it back.
  const ranges = new Map([...committedAnnotations.values(), ...annotations].map((a) => [a.id, a]));
  writeAnnotations(sortIds([...ranges.keys()]).map((id) => ranges.get(id)!));
  writeHisnIds(hisn.rows, recordedIds, sha256);
  console.log(
    `Recorded annotations for ${review.newAnnotations.length} items and ${ids.added.length + ids.changed.length} Hisn IDs.`,
  );
}

const errors = validateBundle(bundle, quran);
if (errors.length > 0) fail(`Bundle is invalid:\n  ${errors.slice(0, 30).join('\n  ')}`);

const content = {
  ...bundle,
  // After the annotations are written: they are among the inputs.
  inputsSha256: contentInputsHash(),
  items: withoutEnglish(bundle.items),
};
const shipped = { ...content, bundleSha256: bundleHash(content) };
const unshippable = shippingErrors(shipped);
if (unshippable.length > 0) {
  fail(`The bundle may not be written:\n  ${unshippable.slice(0, 30).join('\n  ')}`);
}
mkdirSync(GENERATED_DIR, { recursive: true });
writeFileSync(BUNDLE_PATH, JSON.stringify(shipped));

const report = reportPath();
mkdirSync(path.dirname(report), { recursive: true });
const lookup = {
  hisn: new Map(hisn.rows.map((r) => [r.id, r])),
  dorar: new Map(dorar.rows.map((r) => [r.id, r])),
};
writeFileSync(
  report,
  renderReport(
    bundle,
    review,
    lookup,
    new Date().toISOString(),
    approvedSha256,
    BRACKET_COUNTS,
    OWNER_COUNTS,
  ),
);

const pending = pendingReview(review);
console.log(
  `Bundle: ${bundle.items.length} azkar, ${(JSON.stringify(shipped).length / 1024).toFixed(0)} KB -> ${path.relative(process.cwd(), BUNDLE_PATH)}`,
);
for (const c of bundle.collections) console.log(`  ${c.id}: ${c.itemIds.length}`);
console.log(`Report: ${report}`);
console.log('Open review items:');
for (const [k, n] of Object.entries(pending)) console.log(`  ${k}: ${n}`);
const toApprove = Object.entries(review.bracketCountsToApprove);
if (toApprove.length > 0) {
  console.log('Counts to approve in src/content/bracket-counts.ts, as the source writes them:');
  for (const [id, numbers] of toApprove) console.log(`  '${id}': [${numbers.join(', ')}],`);
}
console.log(
  bundle.signedOff
    ? 'Signed off.'
    : 'Not signed off: production builds are refused. Preview and development builds work. ' +
        'The report ends with the lines a sign-off needs.',
);

if (args.has('--release')) {
  if (!bundle.signedOff) fail('Release gate: content review is not complete and signed off.');
}
