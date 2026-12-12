// npm run content:build - builds the Azkar bundle from the private sources.
//   --write-annotations  record ranges for new items in src/content/annotations.json
//   --accept-changed=<id,id>  re-annotate items whose source text changed, after
//                        reviewing the change (implies --write-annotations)
//   --release            fail unless every review item is closed and the report is signed off
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { COLLECTION_SOURCES } from '../../src/content/collections';
import { DISPUTE_DECISIONS } from '../../src/content/disputed';
import {
  CONFIRMED_MERGES,
  CONFIRMED_WORDING,
  DISTINCT_PAIRS,
  REJECTED_MERGES,
} from '../../src/content/merge-decisions';
import { SIGN_OFF } from '../../src/content/sign-off';
import { CONFIRMED_VERSES, REVIEWED_VERSE_ITEMS } from '../../src/content/verses';
import { readAnnotations, writeAnnotations } from './lib/annotations';
import { buildBundle } from './lib/merge';
import { BUNDLE_PATH, GENERATED_DIR, reportPath } from './lib/paths';
import { loadQuran } from './lib/quran';
import { renderReport } from './lib/report';
import { loadDorar, loadHisn, sha256 } from './lib/sources';
import { pendingReview, validateBundle } from './lib/validate';

const argv = process.argv.slice(2);
const args = new Set(argv);
const accepted = new Set(
  argv
    .filter((a) => a.startsWith('--accept-changed='))
    .flatMap((a) => a.slice('--accept-changed='.length).split(','))
    .filter(Boolean),
);
const committedAnnotations = readAnnotations();
for (const id of accepted) committedAnnotations.delete(id);
const hisn = loadHisn();
const dorar = loadDorar();
const quran = loadQuran();

const { bundle, review, annotations } = buildBundle({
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
  },
  collections: COLLECTION_SOURCES,
  annotations: committedAnnotations,
  hash: sha256,
  signOff: SIGN_OFF,
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

if (review.staleAnnotations.length > 0) {
  fail(
    `Source text changed for ${review.staleAnnotations.length} annotated items ` +
      `(${review.staleAnnotations.join(',')}). Review the change in the content repo, then run ` +
      `npm run content:build -- --accept-changed=<ids> and commit src/content/annotations.json.`,
  );
}
if (review.newAnnotations.length > 0) {
  if (args.has('--write-annotations') || accepted.size > 0) {
    writeAnnotations(annotations);
    console.log(`Recorded annotations for ${review.newAnnotations.length} items.`);
  } else {
    fail(
      `${review.newAnnotations.length} items have no committed annotations. ` +
        'Run npm run content:build -- --write-annotations and commit src/content/annotations.json.',
    );
  }
}

const errors = validateBundle(bundle, quran);
if (errors.length > 0) fail(`Bundle is invalid:\n  ${errors.slice(0, 30).join('\n  ')}`);

mkdirSync(GENERATED_DIR, { recursive: true });
writeFileSync(BUNDLE_PATH, JSON.stringify(bundle));

const report = reportPath();
mkdirSync(path.dirname(report), { recursive: true });
const lookup = {
  hisn: new Map(hisn.rows.map((r) => [r.id, r])),
  dorar: new Map(dorar.rows.map((r) => [r.id, r])),
};
writeFileSync(report, renderReport(bundle, review, lookup, new Date().toISOString()));

const pending = pendingReview(review);
console.log(
  `Bundle: ${bundle.items.length} azkar, ${(JSON.stringify(bundle).length / 1024).toFixed(0)} KB -> ${path.relative(process.cwd(), BUNDLE_PATH)}`,
);
for (const c of bundle.collections) console.log(`  ${c.id}: ${c.itemIds.length}`);
console.log(`Report: ${report}`);
console.log('Open review items:');
for (const [k, n] of Object.entries(pending)) console.log(`  ${k}: ${n}`);

if (args.has('--release')) {
  const open = Object.values(pending).reduce((a, b) => a + b, 0);
  if (open > 0 || !bundle.signedOff)
    fail('Release gate: content review is not complete and signed off.');
}
