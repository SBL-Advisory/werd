import { dateKey } from '@/features/prayer/domain/zoned-date';

import type { AzkarClock } from './clock';
import { itemIndex, type Progress } from './lists';
import { roundAt, roundId, startedByFajr, type Round } from './rounds';
import type { AzkarBundle } from './schema';

/** Where the zikr of an old ID is now, for the IDs a content update merged into another. */
export type MergedIds = ReadonlyMap<string, string>;

const merged = new WeakMap<AzkarBundle, MergedIds>();

/** Built once per bundle. An ID that still has its own zikr is never moved. */
export function mergedIds(bundle: AzkarBundle): MergedIds {
  let ids = merged.get(bundle);
  if (!ids) {
    const live = itemIndex(bundle);
    ids = new Map(
      bundle.items.flatMap(({ id, sourceIds }) =>
        sourceIds.filter((old) => !live.has(old)).map((old) => [old, id] as const),
      ),
    );
    merged.set(bundle, ids);
  }
  return ids;
}

/** The IDs as the bundle has them now, each once, at its first place. */
export function currentIds(ids: string[], moved: MergedIds): string[] {
  return [...new Set(ids.map((id) => moved.get(id) ?? id))];
}

type Counted = Round & { itemId: string; count: number };

/**
 * Counts from before a list had several rounds a day, given to the rounds of
 * the moment. They count for today, or for the day the present round belongs
 * to, which after midnight is still the one before. Older ones are left out.
 * A finished list is given only to a round that had started by Fajr of its
 * day: it was most likely read in an earlier one otherwise, and a later round,
 * such as the evening, must not open already done.
 */
export function placeInRounds(
  counts: Counted[],
  now: Date,
  clock: AzkarClock,
  finished: (listId: string, progress: Progress) => boolean,
): Counted[] {
  const today = dateKey(clock.today);
  const lists = byRound(counts);
  return counts.flatMap((count) => {
    const round = roundAt(count.listId, now, clock);
    const { day, part } = round;
    if (count.day !== today && count.day !== day) return [];
    const done = finished(count.listId, lists[roundId(count)] ?? {});
    return done && !startedByFajr(round, count.day, clock) ? [] : [{ ...count, day, part }];
  });
}

/** Counts by round and item. Where an item has several, the highest. */
export function byRound(counts: Counted[]): Record<string, Progress> {
  const progress: Record<string, Progress> = {};
  for (const { itemId, count, ...round } of counts) {
    const items = (progress[roundId(round)] ??= {});
    items[itemId] = Math.max(items[itemId] ?? 0, count);
  }
  return progress;
}
