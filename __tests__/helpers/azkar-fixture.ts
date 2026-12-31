import type { AzkarBundle, Zikr } from '@/features/azkar/domain/schema';

/**
 * Made-up items in Latin letters. Tests never hold religious text: the real
 * bundle is private and is not in this repository.
 */
export function zikr(id: string, overrides: Partial<Zikr> = {}): Zikr {
  const arabic = overrides.arabic ?? `Label. Wording of ${id}. (Three times)`;
  return {
    id,
    arabic,
    arabicSource: arabic,
    segments: [
      { kind: 'label', start: 0, end: 7 },
      { kind: 'wording', start: 7, end: arabic.length - 14 },
      { kind: 'count', start: arabic.length - 14, end: arabic.length },
    ],
    count: 3,
    english: null,
    evidence: null,
    references: [{ source: 'dorar', sourceId: id, text: ` Reference for ${id} ` }],
    sourceIds: [id],
    verses: [],
    sourceUrl: null,
    ...overrides,
  };
}

export function fixtureBundle(): AzkarBundle {
  return {
    schemaVersion: 1,
    placeholder: true,
    signedOff: false,
    inputsSha256: null,
    bundleSha256: null,
    sources: [],
    quran: null,
    items: [zikr('dorar-1'), zikr('dorar-2', { count: null }), zikr('dorar-3'), zikr('hisn-1-1')],
    collections: [
      { id: 'morning-evening', itemIds: ['dorar-1', 'dorar-2'] },
      { id: 'sleep', itemIds: ['dorar-3', 'dorar-404'] },
      { id: 'waking', itemIds: [] },
      { id: 'after-prayer', itemIds: ['hisn-1-1'] },
    ],
    library: [
      {
        id: 'ch-1',
        title: 'Chapter one',
        itemIds: [],
        children: [{ id: 'sec-1', title: 'Section one', itemIds: ['dorar-3'], children: [] }],
      },
    ],
  };
}

const shared = fixtureBundle();

/** Stands in for `@/features/azkar/content`: CI has no bundle, only a developer's computer has. */
export const contentMock = { azkarBundle: () => shared };
