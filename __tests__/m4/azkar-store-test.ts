/**
 * @jest-environment node
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  loadCounts,
  loadFavorites,
  loadMyWerd,
  moveItems,
  pruneProgress,
  resetRound,
  saveCount,
  saveMyWerd,
  setFavorite,
} from '@/db/azkar-repository';
import { migrate, MIGRATIONS } from '@/db/migrations';
import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { azkarClock } from '@/features/azkar/domain/clock';
import { roundAt, roundId, type Round } from '@/features/azkar/domain/rounds';
import { mergedIds } from '@/features/azkar/domain/stored';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';
import { memoryDatabase } from '../helpers/node-sqlite';

async function freshDatabase() {
  const db = memoryDatabase();
  await migrate(db);
  return db;
}

const CALCULATION = {
  methodId: 'Egyptian',
  asrMethod: 'standard',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
} as const;

/** Without a location: morning from 03:00, evening and the night from 15:00. */
const clockOf = (now: Date) =>
  azkarClock(adhanProvider, now, 'UTC', null, { ...CALCULATION, adjustmentsMinutes: {} });
const NOON = new Date('2026-06-10T12:00:00Z');
const round = (listId: string, now = NOON): Round => {
  const { day, part } = roundAt(listId, now, clockOf(now));
  return { listId, day, part };
};
const load = (now = NOON, bundle = fixtureBundle()) =>
  useAzkar.getState().load(now, clockOf(now), bundle);
/** Lets the writes nobody waits for finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const counted = (of: Round) => useAzkar.getState().progress[roundId(of)] ?? {};

const SLEEP: Round = { listId: 'sleep', day: '2026-06-10', part: '' };

beforeEach(() => {
  useAzkar.setState({ loaded: false, progress: {}, favorites: [], myWerd: [] });
});
afterEach(() => jest.restoreAllMocks());

describe('azkar repository', () => {
  it('saves counts by round, and replaces a count', async () => {
    const db = await freshDatabase();
    const morning = { listId: 'morning-evening', day: '2026-06-10', part: 'morning' };
    await saveCount(db, morning, 'dorar-1', 1);
    await saveCount(db, morning, 'dorar-1', 2);
    await saveCount(db, { ...morning, part: 'evening' }, 'dorar-1', 1);
    await saveCount(db, { ...morning, day: '2026-06-09' }, 'dorar-1', 3);
    const stored = await loadCounts(db, '2026-06-10');
    expect(stored).toHaveLength(2);
    expect(stored).toContainEqual({ ...morning, itemId: 'dorar-1', count: 2 });
    expect(stored).toContainEqual({ ...morning, part: 'evening', itemId: 'dorar-1', count: 1 });
  });

  it('resets one round and prunes old days', async () => {
    const db = await freshDatabase();
    const after = (part: string, day = '2026-06-10') => ({ listId: 'after-prayer', day, part });
    await saveCount(db, after('dhuhr'), 'dorar-1', 1);
    await saveCount(db, after('asr'), 'dorar-1', 1);
    await saveCount(db, after('asr', '2026-06-01'), 'dorar-1', 1);
    await resetRound(db, after('asr'));
    await pruneProgress(db, '2026-06-03');
    const stored = await loadCounts(db, '2026-01-01');
    expect(stored).toEqual([{ ...after('dhuhr'), itemId: 'dorar-1', count: 1 }]);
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

  it('moves everything saved for a zikr to the one it was merged into', async () => {
    const db = await freshDatabase();
    await saveMyWerd(db, ['old', 'other', 'kept']);
    await setFavorite(db, 'old', true);
    await saveCount(db, SLEEP, 'old', 3);
    await saveCount(db, SLEEP, 'kept', 1);
    await moveItems(db, [['old', 'kept']]);
    expect(await loadMyWerd(db)).toEqual(['kept', 'other']);
    expect(await loadFavorites(db)).toEqual(['kept']);
    expect(await loadCounts(db, '2026-06-10')).toEqual([{ ...SLEEP, itemId: 'kept', count: 3 }]);
  });
});

describe('azkar store', () => {
  it('counts up to the target and keeps the count after reloading', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    const finished = [1, 2, 3, 4, 5].map(() => useAzkar.getState().count(SLEEP, 'dorar-1', 3));
    // Only the count that reaches the target says so, which is when the reader moves on.
    expect(finished).toEqual([false, false, true, false, false]);
    expect(counted(SLEEP)).toEqual({ 'dorar-1': 3 });
    await settle();
    useAzkar.setState({ progress: {} });
    await load();
    expect(counted(SLEEP)).toEqual({ 'dorar-1': 3 });
  });

  it('takes counts back in the order made, also in what is saved', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    const { count, undo } = useAzkar.getState();
    const shown = ['dorar-1', 'dorar-2'];
    count(SLEEP, 'dorar-1', 3);
    count(SLEEP, 'dorar-1', 3);
    count(SLEEP, 'dorar-2', 1);
    count(SLEEP, 'dorar-3', 1);
    // One that has left the list is passed over.
    expect(undo(SLEEP, shown)).toBe('dorar-2');
    expect(undo(SLEEP, shown)).toBe('dorar-1');
    expect(counted(SLEEP)).toEqual({ 'dorar-1': 1, 'dorar-3': 1 });
    await settle();
    expect(await loadCounts(db, SLEEP.day)).toEqual([
      { ...SLEEP, itemId: 'dorar-1', count: 1 },
      { ...SLEEP, itemId: 'dorar-3', count: 1 },
    ]);
    expect(undo(SLEEP, shown)).toBe('dorar-1');
    expect(undo(SLEEP, shown)).toBeNull();
    expect(undo({ ...SLEEP, day: '2026-06-09' }, shown)).toBeNull();
  });

  it('does not count before what is saved was read', () => {
    useAzkar.getState().count(SLEEP, 'dorar-1', 3);
    expect(useAzkar.getState().progress).toEqual({});
  });

  it('counts the evening apart from the morning, and each prayer apart', async () => {
    attachAzkarDatabase(await freshDatabase());
    await load();
    for (const [list, before, after] of [
      ['morning-evening', '06:00', '16:00'],
      ['after-prayer', '12:10', '16:10'],
    ] as const) {
      const first = round(list, new Date(`2026-06-10T${before}:00Z`));
      const second = round(list, new Date(`2026-06-10T${after}:00Z`));
      expect(useAzkar.getState().count(first, 'dorar-1', 1)).toBe(true);
      expect(counted(second)).toEqual({});
      expect(useAzkar.getState().count(second, 'dorar-1', 1)).toBe(true);
    }
  });

  it('keeps a night in one piece when it is read again after midnight', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    const late = new Date('2026-06-10T23:59:30Z');
    await load(late);
    useAzkar.getState().count(round('sleep', late), 'dorar-1', 33);
    await settle();
    attachAzkarDatabase({ ...db });
    const night = new Date('2026-06-11T00:30:00Z');
    await load(night);
    expect(counted(round('sleep', night))).toEqual({ 'dorar-1': 1 });
    // Not the next night's.
    expect(counted(round('sleep', new Date('2026-06-11T23:30:00Z')))).toEqual({});
  });

  it('clears days past the week kept', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await saveCount(db, { ...SLEEP, day: '2026-06-02' }, 'dorar-1', 1);
    await saveCount(db, { ...SLEEP, day: '2026-06-03' }, 'dorar-1', 1);
    await useAzkar.getState().prune({ year: 2026, month: 6, day: 10 });
    expect((await loadCounts(db, '2026-01-01')).map((c) => c.day)).toEqual(['2026-06-03']);
  });

  it('resets a round', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    const waking = round('waking');
    useAzkar.getState().count(SLEEP, 'dorar-1', 3);
    useAzkar.getState().count(waking, 'dorar-2', 3);
    await useAzkar.getState().reset(SLEEP);
    expect(useAzkar.getState().progress).toEqual({ [roundId(waking)]: { 'dorar-2': 1 } });
    expect(await loadCounts(db, '2026-06-10')).toHaveLength(1);
  });

  it('starts again from nothing when a tap comes while the reset is saved', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    for (let i = 0; i < 5; i++) useAzkar.getState().count(SLEEP, 'dorar-1', 10);
    const reset = useAzkar.getState().reset(SLEEP);
    useAzkar.getState().count(SLEEP, 'dorar-1', 10);
    await reset;
    expect(counted(SLEEP)).toEqual({ 'dorar-1': 1 });
    await settle();
    expect(await loadCounts(db, '2026-06-10')).toEqual([{ ...SLEEP, itemId: 'dorar-1', count: 1 }]);
  });

  it('puts the counts back when the reset could not be saved', async () => {
    const db = await freshDatabase();
    const run = db.runAsync;
    db.runAsync = async (source, ...params) => {
      if (source.startsWith('DELETE')) throw new Error('full');
      return run(source, ...params);
    };
    attachAzkarDatabase(db);
    await load();
    for (const id of ['dorar-1', 'dorar-1', 'dorar-2']) {
      useAzkar.getState().count(SLEEP, id, 10);
    }
    const reset = useAzkar.getState().reset(SLEEP);
    useAzkar.getState().count(SLEEP, 'dorar-3', 10);
    await expect(reset).rejects.toThrow('full');
    const shown = { 'dorar-1': 2, 'dorar-2': 1, 'dorar-3': 1 };
    expect(counted(SLEEP)).toEqual(shown);
    await settle();
    // The screen shows what is saved.
    const stored = await loadCounts(db, '2026-06-10');
    expect(Object.fromEntries(stored.map((c) => [c.itemId, c.count]))).toEqual(shown);
  });

  it('toggles favorites and saves My Werd without duplicates', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    await useAzkar.getState().toggleFavorite('dorar-1');
    expect(useAzkar.getState().favorites).toEqual(['dorar-1']);
    await useAzkar.getState().toggleFavorite('dorar-1');
    expect(useAzkar.getState().favorites).toEqual([]);
    await useAzkar.getState().setMyWerd(['b', 'a', 'b']);
    expect(useAzkar.getState().myWerd).toEqual(['b', 'a']);
    expect(await loadMyWerd(db)).toEqual(['b', 'a']);
  });

  it('puts only the favorite that could not be saved back', async () => {
    const db = await freshDatabase();
    for (const id of ['a', 'b', 'c']) {
      await db.runAsync('INSERT INTO favorites (item_id, added_at) VALUES (?, ?)', id, id);
    }
    const run = db.runAsync;
    db.runAsync = async (source, ...params) => {
      if (params.includes('b') || params.includes('new')) throw new Error('full');
      return run(source, ...params);
    };
    attachAzkarDatabase(db);
    await load();
    const { toggleFavorite } = useAzkar.getState();
    const results = await Promise.allSettled(['b', 'new', 'd'].map((id) => toggleFavorite(id)));
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected', 'fulfilled']);
    expect(useAzkar.getState().favorites).toEqual(['a', 'b', 'c', 'd']);
  });

  it('reads what is saved again after the database is attached again', async () => {
    attachAzkarDatabase(await freshDatabase());
    await load();
    expect(useAzkar.getState().loaded).toBe(true);
    attachAzkarDatabase(await freshDatabase());
    expect(useAzkar.getState().loaded).toBe(false);
  });
});

describe('a phone that cannot write', () => {
  /** Reads work, and every write fails, as with a full storage. */
  async function fullPhone() {
    const db = await freshDatabase();
    await saveMyWerd(db, ['a', 'b', 'c', 'd', 'e']);
    const full = async () => {
      throw new Error('database or disk is full');
    };
    return { ...db, saved: db, runAsync: full, withExclusiveTransactionAsync: full };
  }

  it('still reads the lists and counts', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    attachAzkarDatabase(await fullPhone());
    await load();
    expect(useAzkar.getState().myWerd).toHaveLength(5);
    expect(useAzkar.getState().count(SLEEP, 'dorar-1', 1)).toBe(true);
    await settle();
  });

  it('refuses to change lists that were not read, so none replaces the saved one', async () => {
    const { saved, ...db } = await fullPhone();
    let broken = true;
    attachAzkarDatabase({
      ...saved,
      getAllAsync: async (...args) => {
        if (broken) throw new Error('unreadable');
        return db.getAllAsync(...args) as never;
      },
    });
    await expect(load()).rejects.toThrow('unreadable');
    await expect(useAzkar.getState().setMyWerd(['new'])).rejects.toThrow();
    await expect(useAzkar.getState().toggleFavorite('new')).rejects.toThrow();
    await expect(useAzkar.getState().reset(SLEEP)).rejects.toThrow();
    expect(await loadMyWerd(saved)).toHaveLength(5);
    // The next try reads them.
    broken = false;
    await load();
    expect(useAzkar.getState().myWerd).toHaveLength(5);
  });

  it('puts My Werd back to what is saved, not to an earlier change that failed too', async () => {
    attachAzkarDatabase(await fullPhone());
    await load();
    const { setMyWerd } = useAzkar.getState();
    await Promise.allSettled([setMyWerd(['a', 'b', 'c', 'd']), setMyWerd(['a', 'b', 'c'])]);
    expect(useAzkar.getState().myWerd).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('My Werd saves', () => {
  it('land in the order made when several run at once', async () => {
    const db = await freshDatabase();
    attachAzkarDatabase(db);
    await load();
    await Promise.all([
      useAzkar.getState().setMyWerd(['a', 'b', 'c']),
      useAzkar.getState().setMyWerd(['b', 'a', 'c']),
      useAzkar.getState().setMyWerd(['b', 'c', 'a']),
    ]);
    expect(useAzkar.getState().myWerd).toEqual(['b', 'c', 'a']);
    expect(await loadMyWerd(db)).toEqual(['b', 'c', 'a']);
  });

  it('do not make a count or a favorite made meanwhile fail', async () => {
    // Two connections to one file, as on the phone: the second holds the write lock.
    const folder = mkdtempSync(join(tmpdir(), 'werd-'));
    const main = new DatabaseSync(join(folder, 'werd.db'));
    const second = new DatabaseSync(join(folder, 'werd.db'));
    const pause = () => new Promise((resolve) => setTimeout(resolve, 2));
    const over = (raw: DatabaseSync): Database['runAsync'] => {
      return async (source, ...params) => {
        await pause();
        return raw.prepare(source).run(...params);
      };
    };
    const db: Database = {
      ...memoryDatabase(),
      execAsync: async (source) => main.exec(source),
      runAsync: over(main),
      getFirstAsync: async (source) => main.prepare(source).get() as never,
      getAllAsync: async (source, ...params) => main.prepare(source).all(...params) as never,
      withTransactionAsync: (task) => task(),
      withExclusiveTransactionAsync: async (task) => {
        second.exec('BEGIN');
        await task({ runAsync: over(second) });
        second.exec('COMMIT');
      },
    };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await migrate(db);
      // The wait is for other writers. In one thread it could only run out.
      main.exec('PRAGMA busy_timeout = 0');
      attachAzkarDatabase(db);
      await load();
      const saving = useAzkar.getState().setMyWerd(['a', 'b', 'c', 'd', 'e', 'f']);
      await pause();
      await pause();
      await pause();
      useAzkar.getState().count(SLEEP, 'dorar-1', 3);
      await Promise.all([saving, useAzkar.getState().toggleFavorite('dorar-1')]);
      expect(warn).not.toHaveBeenCalled();
      expect(await loadCounts(db, '2026-06-10')).toEqual([
        { ...SLEEP, itemId: 'dorar-1', count: 1 },
      ]);
      expect(await loadFavorites(db)).toEqual(['dorar-1']);
    } finally {
      main.close();
      second.close();
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('wait for another connection instead of failing at once', async () => {
    const db = await freshDatabase();
    const row = await db.getFirstAsync<{ timeout: number }>('PRAGMA busy_timeout');
    expect(row?.timeout).toBeGreaterThanOrEqual(500);
    expect(row?.timeout).toBeLessThanOrEqual(2000);
  });
});

describe('an update from the released version', () => {
  /** A database as version 4 left it, the last before counts had rounds. */
  async function released(counts: [day: string, list: string, item: string, count: number][]) {
    const db = memoryDatabase();
    await migrate(db, MIGRATIONS.slice(0, 4));
    for (const row of counts) {
      await db.runAsync(
        'INSERT INTO azkar_progress (day, list_id, item_id, count) VALUES (?, ?, ?, ?)',
        ...row,
      );
    }
    await db.runAsync("INSERT INTO favorites (item_id, added_at) VALUES ('dorar-2', '2026')");
    await saveMyWerd(db, ['dorar-3', 'dorar-1']);
    await migrate(db);
    return db;
  }

  it('keeps the counts of today, the favorites and My Werd', async () => {
    const db = await released([
      ['2026-06-10', 'morning-evening', 'dorar-1', 3],
      ['2026-06-10', 'after-prayer', 'dorar-1', 2],
      ['2026-06-10', 'sleep', 'dorar-1', 1],
      ['2026-06-10', 'my-werd', 'dorar-3', 1],
      ['2026-06-09', 'my-werd', 'dorar-1', 1],
    ]);
    attachAzkarDatabase(db);
    await load();
    const check = () => {
      expect(counted(round('morning-evening'))).toEqual({ 'dorar-1': 3 });
      expect(counted(round('after-prayer'))).toEqual({ 'dorar-1': 2 });
      expect(counted(round('sleep'))).toEqual({ 'dorar-1': 1 });
      expect(counted(round('my-werd'))).toEqual({ 'dorar-3': 1 });
      expect(useAzkar.getState().favorites).toEqual(['dorar-2']);
      expect(useAzkar.getState().myWerd).toEqual(['dorar-3', 'dorar-1']);
    };
    check();
    // Once only: read in the morning, they are not given to the evening at the next start.
    await settle();
    attachAzkarDatabase({ ...db });
    const evening = new Date('2026-06-10T17:00:00Z');
    await load(evening);
    check();
    expect(counted(round('morning-evening', evening))).toEqual({});
  });

  it('keeps a night that was begun before midnight, and no other list of that day', async () => {
    attachAzkarDatabase(
      await released([
        ['2026-06-10', 'sleep', 'dorar-1', 2],
        ['2026-06-11', 'sleep', 'dorar-1', 1],
        ['2026-06-10', 'waking', 'dorar-2', 1],
      ]),
    );
    const night = new Date('2026-06-11T00:30:00Z');
    await load(night);
    expect(counted(round('sleep', night))).toEqual({ 'dorar-1': 2 });
    expect(counted(round('waking', night))).toEqual({});
  });
});

describe('lists finished on the day of the update', () => {
  const FINISHED: [string, string, number][] = [
    ['morning-evening', 'dorar-1', 3],
    ['morning-evening', 'dorar-2', 1],
    ['after-prayer', 'hisn-1-1', 3],
    ['sleep', 'dorar-3', 3],
    ['my-werd', 'dorar-1', 3],
  ];
  const LISTS = ['morning-evening', 'after-prayer', 'sleep', 'my-werd'];

  /** Updates a database that holds these counts, and names the lists that show any at `now`. */
  async function updateAt(now: Date, counts = FINISHED) {
    const db = memoryDatabase();
    await migrate(db, MIGRATIONS.slice(0, 4));
    await saveMyWerd(db, ['dorar-1']);
    for (const row of counts) {
      await db.runAsync(
        `INSERT INTO azkar_progress (day, list_id, item_id, count) VALUES ('2026-06-10', ?, ?, ?)`,
        ...row,
      );
    }
    await migrate(db);
    attachAzkarDatabase(db);
    await load(now);
    return LISTS.filter((list) => Object.keys(counted(round(list, now))).length > 0);
  }

  it('do not open the evening, the next prayer or the coming night as done', async () => {
    expect(await updateAt(new Date('2026-06-10T19:00:00Z'))).toEqual(['my-werd']);
  });

  it('stay finished in the morning, and so does last night', async () => {
    const kept = await updateAt(new Date('2026-06-10T08:00:00Z'));
    expect(kept).toEqual(['morning-evening', 'sleep', 'my-werd']);
  });

  it('do not open as done just after midnight', async () => {
    expect(await updateAt(new Date('2026-06-11T00:30:00Z'))).toEqual(['my-werd']);
  });

  it('are carried on when only half read', async () => {
    const half = FINISHED.filter(([, item]) => item !== 'dorar-2').map(
      ([list, item]): [string, string, number] => [list, item, 1],
    );
    expect(await updateAt(new Date('2026-06-10T19:00:00Z'), half)).toEqual(LISTS);
  });
});

describe('a content update that merges azkar', () => {
  const bundle = fixtureBundle();
  const updated = {
    ...bundle,
    items: [
      zikr('dorar-1', { sourceIds: ['dorar-1', 'hisn-9-9', 'dorar-2'] }),
      zikr('dorar-2'),
      zikr('dorar-3'),
    ],
  };

  it('knows where each merged zikr went, and leaves those still there alone', () => {
    expect([...mergedIds(updated)]).toEqual([['hisn-9-9', 'dorar-1']]);
  });

  it('keeps it in favorites, My Werd and the counts, once', async () => {
    const db = await freshDatabase();
    await saveMyWerd(db, ['hisn-9-9', 'dorar-3', 'dorar-1']);
    await setFavorite(db, 'hisn-9-9', true);
    await saveCount(db, SLEEP, 'hisn-9-9', 3);
    attachAzkarDatabase(db);
    await load(NOON, updated);
    const check = () => {
      expect(useAzkar.getState().myWerd).toEqual(['dorar-1', 'dorar-3']);
      expect(useAzkar.getState().favorites).toEqual(['dorar-1']);
      expect(counted(SLEEP)).toEqual({ 'dorar-1': 3 });
    };
    check();
    await settle();
    // Saved under the new ID, so taking the favorite out keeps it out.
    attachAzkarDatabase({ ...db });
    await load();
    check();
    await useAzkar.getState().toggleFavorite('dorar-1');
    expect(await loadFavorites(db)).toEqual([]);
  });
});
