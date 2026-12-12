import type { Database } from './types';

/** Progress is kept for this many days, then cleared. */
export const PROGRESS_KEEP_DAYS = 7;

export type DayProgress = Record<string, Record<string, number>>;

/** Every list's counts for one day, by list then item. */
export async function loadDayProgress(db: Database, day: string): Promise<DayProgress> {
  const rows = await db.getAllAsync<{ list_id: string; item_id: string; count: number }>(
    'SELECT list_id, item_id, count FROM azkar_progress WHERE day = ?',
    day,
  );
  const progress: DayProgress = {};
  for (const row of rows) (progress[row.list_id] ??= {})[row.item_id] = row.count;
  return progress;
}

export async function saveCount(
  db: Database,
  day: string,
  listId: string,
  itemId: string,
  count: number,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO azkar_progress (day, list_id, item_id, count) VALUES (?, ?, ?, ?)
     ON CONFLICT(day, list_id, item_id) DO UPDATE SET count = excluded.count`,
    day,
    listId,
    itemId,
    count,
  );
}

export async function resetList(db: Database, day: string, listId: string): Promise<void> {
  await db.runAsync('DELETE FROM azkar_progress WHERE day = ? AND list_id = ?', day, listId);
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
    await txn.runAsync('DELETE FROM my_werd');
    for (const [position, itemId] of itemIds.entries()) {
      await txn.runAsync('INSERT INTO my_werd (item_id, position) VALUES (?, ?)', itemId, position);
    }
  });
}
