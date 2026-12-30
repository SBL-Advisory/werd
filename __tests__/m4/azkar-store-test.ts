/**
 * @jest-environment node
 */
import {
  loadDayProgress,
  loadFavorites,
  loadMyWerd,
  pruneProgress,
  resetList,
  saveCount,
  saveMyWerd,
  setFavorite,
} from '@/db/azkar-repository';
import { migrate } from '@/db/migrations';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';

import { memoryDatabase } from '../helpers/node-sqlite';

async function freshDatabase() {
  const db = memoryDatabase();
  await migrate(db);
  return db;
}

describe('azkar repository', () => {
  it('saves counts by day and list, and replaces a count', async () => {
    const db = await freshDatabase();
    await saveCount(db, '2026-06-10', 'sleep', 'dorar-1', 1);
    await saveCount(db, '2026-06-10', 'sleep', 'dorar-1', 2);
    await saveCount(db, '2026-06-10', 'my-werd', 'dorar-1', 1);
    await saveCount(db, '2026-06-09', 'sleep', 'dorar-1', 3);
    expect(await loadDayProgress(db, '2026-06-10')).toEqual({
      sleep: { 'dorar-1': 2 },
      'my-werd': { 'dorar-1': 1 },
    });
  });

  it('resets one list and prunes old days', async () => {
    const db = await freshDatabase();
    await saveCount(db, '2026-06-10', 'sleep', 'dorar-1', 1);
    await saveCount(db, '2026-06-10', 'waking', 'dorar-2', 1);
    await saveCount(db, '2026-06-01', 'sleep', 'dorar-1', 1);
    await resetList(db, '2026-06-10', 'sleep');
    await pruneProgress(db, '2026-06-03');
    expect(await loadDayProgress(db, '2026-06-10')).toEqual({ waking: { 'dorar-2': 1 } });
    expect(await loadDayProgress(db, '2026-06-01')).toEqual({});
  });

  it('keeps favorites in the order added, without duplicates', async () => {
    const db = await freshDatabase();
    await setFavorite(db, 'dorar-2', true);
    await setFavorite(db, 'dorar-1', true);
    await setFavorite(db, 'dorar-2', true);
    expect(await loadFavorites(db)).toHaveLength(2);
    await setFavorite(db, 'dorar-2', false);
    expect(await loadFavorites(db)).toEqual(['dorar-1']);
  });

  it('replaces My Werd with a new order', async () => {
    const db = await freshDatabase();
    await saveMyWerd(db, ['a', 'b', 'c']);
    await saveMyWerd(db, ['c', 'a']);
    expect(await loadMyWerd(db)).toEqual(['c', 'a']);
  });
});

describe('azkar store', () => {
  const day = { year: 2026, month: 6, day: 10 };

  beforeEach(() => {
    useAzkar.setState({ day: null, progress: {}, favorites: [], myWerd: [] });
  });

  it('counts up to the target and keeps the count after reloading', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await useAzkar.getState().load(day);
    const finished = [1, 2, 3, 4, 5].map(() => useAzkar.getState().count('sleep', 'dorar-1', 3));
    // Only the count that reaches the target says so, which is when the reader moves on.
    expect(finished).toEqual([false, false, true, false, false]);
    expect(useAzkar.getState().progress.sleep?.['dorar-1']).toBe(3);
    await new Promise((resolve) => setImmediate(resolve));
    useAzkar.setState({ progress: {} });
    await useAzkar.getState().load(day);
    expect(useAzkar.getState().progress.sleep?.['dorar-1']).toBe(3);
  });

  it('does not count before a day is loaded', () => {
    useAzkar.getState().count('sleep', 'dorar-1', 3);
    expect(useAzkar.getState().progress).toEqual({});
  });

  it('starts a new day with no progress and drops days past the week kept', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await saveCount(db, '2026-06-02', 'sleep', 'dorar-1', 1);
    await saveCount(db, '2026-06-09', 'sleep', 'dorar-1', 1);
    await useAzkar.getState().load(day);
    expect(useAzkar.getState().progress).toEqual({});
    expect(await loadDayProgress(db, '2026-06-02')).toEqual({});
    expect(await loadDayProgress(db, '2026-06-09')).toEqual({ sleep: { 'dorar-1': 1 } });
  });

  it('resets a list', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await useAzkar.getState().load(day);
    useAzkar.getState().count('sleep', 'dorar-1', 3);
    useAzkar.getState().count('waking', 'dorar-2', 3);
    await useAzkar.getState().reset('sleep');
    expect(useAzkar.getState().progress).toEqual({ waking: { 'dorar-2': 1 } });
  });

  it('toggles favorites and saves My Werd without duplicates', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await useAzkar.getState().load(day);
    await useAzkar.getState().toggleFavorite('dorar-1');
    expect(useAzkar.getState().favorites).toEqual(['dorar-1']);
    await useAzkar.getState().toggleFavorite('dorar-1');
    expect(useAzkar.getState().favorites).toEqual([]);
    await useAzkar.getState().setMyWerd(['b', 'a', 'b']);
    expect(useAzkar.getState().myWerd).toEqual(['b', 'a']);
    expect(await loadMyWerd(db)).toEqual(['b', 'a']);
  });

  it('puts a favorite back when it cannot be saved', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await useAzkar.getState().load(day);
    db.raw.exec('DROP TABLE favorites');
    await expect(useAzkar.getState().toggleFavorite('dorar-1')).rejects.toThrow();
    expect(useAzkar.getState().favorites).toEqual([]);
  });
});

describe('My Werd saves', () => {
  it('land in the order made when several run at once', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await useAzkar.getState().load({ year: 2026, month: 6, day: 10 });
    await Promise.all([
      useAzkar.getState().setMyWerd(['a', 'b', 'c']),
      useAzkar.getState().setMyWerd(['b', 'a', 'c']),
      useAzkar.getState().setMyWerd(['b', 'c', 'a']),
    ]);
    expect(useAzkar.getState().myWerd).toEqual(['b', 'c', 'a']);
    expect(await loadMyWerd(db)).toEqual(['b', 'c', 'a']);
  });

  it('read the day again after the database is attached again', async () => {
    const first = await freshDatabase();
    attachAzkarDatabase(first);
    await useAzkar.getState().load({ year: 2026, month: 6, day: 10 });
    expect(useAzkar.getState().day).toBe('2026-06-10');
    attachAzkarDatabase(await freshDatabase());
    expect(useAzkar.getState().day).toBeNull();
  });
});
