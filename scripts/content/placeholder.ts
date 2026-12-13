// npm run content:placeholder - writes a bundle with no religious text, so the app,
// typecheck and tests run without the private sources (CI, new contributors).
// It never overwrites a real bundle unless --force is given.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import {
  AzkarBundleSchema,
  type AzkarBundle,
  type Zikr,
} from '../../src/features/azkar/domain/schema';
import { BUNDLE_PATH, GENERATED_DIR } from './lib/paths';

export function placeholderBundle(): AzkarBundle {
  const item = (n: number): Zikr => {
    const arabic = `نص تجريبي ${n}`;
    return {
      id: `hisn-0-${n}`,
      arabic,
      arabicSource: 'placeholder',
      segments: [{ kind: 'wording', start: 0, end: arabic.length }],
      count: n === 1 ? 3 : null,
      english: { text: `Placeholder text ${n}`, sourceId: `hisn-0-${n}`, complete: true },
      evidence: null,
      references: [{ source: 'hisn', sourceId: `hisn-0-${n}`, text: `Placeholder reference ${n}` }],
      sourceIds: [`hisn-0-${n}`],
      verses: [],
      disputed: n === 4,
      sourceUrl: null,
    };
  };
  const items = [1, 2, 3, 4].map(item);
  return AzkarBundleSchema.parse({
    schemaVersion: 1,
    placeholder: true,
    signedOff: false,
    sources: [],
    quran: null,
    items,
    collections: [
      { id: 'morning-evening', itemIds: ['hisn-0-1', 'hisn-0-2'] },
      { id: 'sleep', itemIds: ['hisn-0-3'] },
      { id: 'waking', itemIds: ['hisn-0-1'] },
      { id: 'after-prayer', itemIds: ['hisn-0-2'] },
    ],
    library: [
      { id: 'placeholder', title: 'Placeholder', itemIds: items.map((i) => i.id), children: [] },
    ],
  });
}

function isPlaceholder(path: string): boolean {
  try {
    return (
      (JSON.parse(readFileSync(path, 'utf8')) as { placeholder?: boolean }).placeholder === true
    );
  } catch {
    return false;
  }
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  if (existsSync(BUNDLE_PATH) && !isPlaceholder(BUNDLE_PATH) && !force) {
    console.log('A real content bundle exists; leaving it in place (use --force to replace it).');
  } else {
    mkdirSync(GENERATED_DIR, { recursive: true });
    writeFileSync(BUNDLE_PATH, JSON.stringify(placeholderBundle()));
    console.log('Wrote the placeholder content bundle.');
  }
}
