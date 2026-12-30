import type { Round } from '@/features/azkar/domain/rounds';

import { WAIT_FOR_LOCK } from './lock-wait';
import type { Database } from './types';

/** Progress is kept for this many days, then cleared. */
export const PROGRESS_KEEP_DAYS = 7;

/** The part of counts made before version 5 of the database, when a list had one round a day. */
export const WHOLE_DAY = 'whole-day';

export type StoredCount = Round & { itemId: string; count: number };

/** Every count of the rounds that belong to `since` or a later day. */
export async function loadCounts(db: Database, since: string): Promise<StoredCount[]> {
  return db.getAllAsync<StoredCount>(
    `SELECT day, list_id AS listId, part, item_id AS itemId, count
     FROM azkar_progress WHERE day >= ?`,
    since,
  );
}

export async function saveCount(
  db: Database,
  round: Round,
  itemId: string,
  count: number,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO azkar_progress (day, list_id, part, item_id, count) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(day, list_id, part, item_id) DO UPDATE SET count = excluded.count`,
    round.day,
    round.listId,
    round.part,
    itemId,
    count,
  );
}

/** Removes a count, as if the zikr had not been begun in that round. */
export async function clearCount(db: Database, round: Round, itemId: string): Promise<void> {
  await db.runAsync(
    'DELETE FROM azkar_progress WHERE day = ? AND list_id = ? AND part = ? AND item_id = ?',
    round.day,
    round.listId,
    round.part,
    itemId,
  );
}

export async function resetRound(db: Database, round: Round): Promise<void> {
  await db.runAsync(
    'DELETE FROM azkar_progress WHERE day = ? AND list_id = ? AND part = ?',
    round.day,
    round.listId,
    round.part,
  );
}

/** Stores the counts made before version 5 in the rounds they were given to, and clears the rest. */
export async function placeWholeDays(db: Database, placed: StoredCount[]): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(WAIT_FOR_LOCK);
    for (const { day, listId, part, itemId, count } of placed) {
      await txn.runAsync(
        `INSERT INTO azkar_progress (day, list_id, part, item_id, count) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(day, list_id, part, item_id) DO UPDATE SET count = max(count, excluded.count)`,
        day,
        listId,
        part,
        itemId,
        count,
      );
    }
    await txn.runAsync('DELETE FROM azkar_progress WHERE part = ?', WHOLE_DAY);
  });
}

/**
 * Moves what is saved for a zikr to the one it was merged into. Where both are
 * saved, one stays: the earlier place, and the higher count.
 */
export async function moveItems(db: Database, moves: [from: string, to: string][]): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(WAIT_FOR_LOCK);
    for (const [from, to] of moves) {
      await txn.runAsync(
        `INSERT INTO favorites (item_id, added_at) SELECT ?, added_at FROM favorites WHERE item_id = ?
         ON CONFLICT(item_id) DO UPDATE SET added_at = min(added_at, excluded.added_at)`,
        to,
        from,
      );
      await txn.runAsync(
        `INSERT INTO my_werd (item_id, position) SELECT ?, position FROM my_werd WHERE item_id = ?
         ON CONFLICT(item_id) DO UPDATE SET position = min(position, excluded.position)`,
        to,
        from,
      );
      await txn.runAsync(
        `INSERT INTO azkar_progress (day, list_id, part, item_id, count)
         SELECT day, list_id, part, ?, count FROM azkar_progress WHERE item_id = ?
         ON CONFLICT(day, list_id, part, item_id) DO UPDATE SET count = max(count, excluded.count)`,
        to,
        from,
      );
      for (const table of ['favorites', 'my_werd', 'azkar_progress']) {
        await txn.runAsync(`DELETE FROM ${table} WHERE item_id = ?`, from);
      }
    }
  });
}

/** Removes progress older than the days kept. Days are ISO dates, so text order is date order. */
export async function pruneProgress(db: Database, oldestKept: string): Promise<void> {
  await db.runAsync('DELETE FROM azkar_progress WHERE day < ?', oldestKept);
}

export async function loadFavorites(db: Database): Promise<string[]> {
  const rows = await db.getAllAsync<{ item_id: string }>(
    'SELECT item_id FROM favorites ORDER BY added_at, item_id',
  );
  return rows.map((r) => r.item_id);
}

export async function setFavorite(db: Database, itemId: string, on: boolean): Promise<void> {
  if (on) {
    await db.runAsync(
      'INSERT OR IGNORE INTO favorites (item_id, added_at) VALUES (?, ?)',
      itemId,
      new Date().toISOString(),
    );
  } else {
    await db.runAsync('DELETE FROM favorites WHERE item_id = ?', itemId);
  }
}

export async function loadMyWerd(db: Database): Promise<string[]> {
  const rows = await db.getAllAsync<{ item_id: string }>(
    'SELECT item_id FROM my_werd ORDER BY position',
  );
  return rows.map((r) => r.item_id);
}

/** Replaces My Werd with the given order. */
export async function saveMyWerd(db: Database, itemIds: string[]): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(WAIT_FOR_LOCK);
    await txn.runAsync('DELETE FROM my_werd');
    for (const [position, itemId] of itemIds.entries()) {
      await txn.runAsync('INSERT INTO my_werd (item_id, position) VALUES (?, ?)', itemId, position);
    }
  });
}
