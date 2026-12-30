import { create } from 'zustand';

import {
  clearCount,
  loadCounts,
  loadFavorites,
  loadMyWerd,
  moveItems,
  placeWholeDays,
  pruneProgress,
  resetRound,
  saveCount,
  saveMyWerd,
  setFavorite,
  PROGRESS_KEEP_DAYS,
  WHOLE_DAY,
} from '@/db/azkar-repository';
import type { Database } from '@/db/types';
import { addDays, dateKey, type CalendarDate } from '@/features/prayer/domain/zoned-date';

import type { AzkarClock } from './domain/clock';
import { listItems, listProgress, type Progress } from './domain/lists';
import { roundId, type Round } from './domain/rounds';
import type { AzkarBundle } from './domain/schema';
import { byRound, currentIds, mergedIds, placeInRounds } from './domain/stored';

type AzkarState = {
  /** Whether what is saved has been read. Until then nothing can be counted or changed. */
  loaded: boolean;
  /**
   * Counts by round (`roundId`), then item. Rounds that are over stay, so a
   * reader open across midnight or a prayer keeps its own.
   */
  progress: Record<string, Progress>;
  /** The items counted since the app started, by round, in the order counted. Undo goes back along it. */
  counted: Record<string, string[]>;
  favorites: string[];
  myWerd: string[];
  /** Reads the personal lists and the counts of these days. Moves what is saved under a merged ID. */
  load(now: Date, clock: AzkarClock, bundle: AzkarBundle): Promise<void>;
  /** Clears counts past the days kept. */
  prune(today: CalendarDate): Promise<void>;
  /** Counts one repetition, up to the target. True when this one reached it. */
  count(round: Round, itemId: string, target: number): boolean;
  /** Takes back the last count made on one of these items. Returns the item, or null without one. */
  undo(round: Round, itemIds: string[]): string | null;
  reset(round: Round): Promise<void>;
  toggleFavorite(itemId: string): Promise<void>;
  /** Replaces My Werd's order, for adding, removing and moving items. */
  setMyWerd(itemIds: string[]): Promise<void>;
};

let database: Database | null = null;

/** The load under way, so a second one cannot put back what was counted since. */
let loading: Promise<void> | null = null;

/** My Werd as last saved, to go back to when a save fails. */
let savedWerd: string[] = [];

/**
 * Writes run one after another. They land in the order made, and none meets
 * the lock My Werd holds while it is saved, on a connection of its own.
 */
let writes: Promise<unknown> = Promise.resolve();

function write<T>(task: (db: Database) => Promise<T>): Promise<T> {
  const to = db();
  const run = writes.then(() => task(to));
  writes = run.catch(() => undefined);
  return run;
}

/**
 * Connects the store to the database it saves to. Attaching again (the
 * database was reopened) forgets what was read, so it is read again.
 */
export function attachAzkarDatabase(db: Database): void {
  if (database === db) return;
  database = db;
  loading = null;
  useAzkar.setState({ loaded: false });
}

function db(): Database {
  if (!database) throw new Error('Azkar store used before the database was attached');
  return database;
}

/** Days read back: a night belongs to the day before it, and a journey west can go back one more. */
const LOAD_DAYS = 2;

/** The place of the last count that can be taken back, or -1. */
export function lastCounted(counted: string[] | undefined, itemIds: string[]): number {
  return counted?.findLastIndex((id) => itemIds.includes(id)) ?? -1;
}

export const useAzkar = create<AzkarState>((set, get) => {
  /** A change on top of lists that were not read would replace the saved ones. */
  const mustBeLoaded = () => {
    if (!get().loaded) throw new Error('Azkar changed before they were read');
  };

  const read = async (now: Date, clock: AzkarClock, bundle: AzkarBundle) => {
    const from = db();
    const merged = mergedIds(bundle);
    const [stored, favorites, myWerd] = await Promise.all([
      loadCounts(from, dateKey(addDays(clock.today, -LOAD_DAYS))),
      loadFavorites(from),
      loadMyWerd(from),
    ]);
    if (from !== database) return;

    const counts = stored.map((c) => ({ ...c, itemId: merged.get(c.itemId) ?? c.itemId }));
    const old = counts.filter((c) => c.part === WHOLE_DAY);
    const personal = {
      favorites: currentIds(favorites, merged),
      myWerd: currentIds(myWerd, merged),
    };
    const placed = placeInRounds(old, now, clock, (listId, progress) => {
      const { done, total } = listProgress(listItems(bundle, listId, personal), progress);
      return total > 0 && done === total;
    });
    savedWerd = personal.myWerd;
    set({
      loaded: true,
      progress: byRound([...counts.filter((c) => c.part !== WHOLE_DAY), ...placed]),
      counted: {},
      ...personal,
    });

    // Not waited for, and tried again at the next start: a full phone must not stop the counting.
    const later = (task: (db: Database) => Promise<unknown>) =>
      write(task).catch((error: unknown) =>
        console.warn('Azkar could not be brought up to date', error),
      );
    const ids = new Set([...stored.map((c) => c.itemId), ...favorites, ...myWerd]);
    const moves = [...merged].filter(([id]) => ids.has(id));
    if (moves.length > 0) void later((to) => moveItems(to, moves));
    if (old.length > 0) void later((to) => placeWholeDays(to, placed));
  };

  /** Saves a count already shown. A lost save only loses a count, which the reader can redo. */
  const store = (save: (db: Database) => Promise<void>) => {
    write(save).catch((error: unknown) => console.warn('Azkar progress could not be saved', error));
  };

  return {
    loaded: false,
    progress: {},
    counted: {},
    favorites: [],
    myWerd: [],

    load: (now, clock, bundle) => {
      if (loading) return loading;
      const run = read(now, clock, bundle).finally(() => {
        if (loading === run) loading = null;
      });
      loading = run;
      return run;
    },

    prune: (today) =>
      write((to) => pruneProgress(to, dateKey(addDays(today, -PROGRESS_KEEP_DAYS)))),

    count: (round, itemId, target) => {
      const { loaded, progress, counted } = get();
      if (!loaded) return false;
      const id = roundId(round);
      const current = progress[id]?.[itemId] ?? 0;
      if (current >= target) return false;
      const next = current + 1;
      set({
        progress: { ...progress, [id]: { ...progress[id], [itemId]: next } },
        counted: { ...counted, [id]: [...(counted[id] ?? []), itemId] },
      });
      store((to) => saveCount(to, round, itemId, next));
      return next === target;
    },

    undo: (round, itemIds) => {
      const id = roundId(round);
      const { progress, counted } = get();
      const made = counted[id] ?? [];
      const last = lastCounted(made, itemIds);
      const itemId = made[last];
      const count = itemId === undefined ? 0 : (progress[id]?.[itemId] ?? 0);
      if (itemId === undefined || count === 0) return null;
      const { [itemId]: _, ...others } = progress[id] ?? {};
      const counts = count > 1 ? { ...others, [itemId]: count - 1 } : others;
      const { [id]: __, ...rounds } = progress;
      set({
        // A round with nothing counted is one not begun.
        progress: Object.keys(counts).length > 0 ? { ...rounds, [id]: counts } : rounds,
        counted: { ...counted, [id]: made.filter((_id, i) => i !== last) },
      });
      store((to) =>
        count > 1 ? saveCount(to, round, itemId, count - 1) : clearCount(to, round, itemId),
      );
      return itemId;
    },

    reset: async (round) => {
      mustBeLoaded();
      const id = roundId(round);
      const { [id]: cleared, ...rest } = get().progress;
      const { [id]: _, ...counted } = get().counted;
      // Before it is saved, so that a count made meanwhile starts from nothing.
      set({ progress: rest, counted });
      try {
        await write((to) => resetRound(to, round));
      } catch (error) {
        const { progress } = get();
        // A count made meanwhile stays: it was saved over the old one.
        set({ progress: { ...progress, [id]: { ...cleared, ...progress[id] } } });
        throw error;
      }
    },

    toggleFavorite: async (itemId) => {
      mustBeLoaded();
      const before = get().favorites;
      const place = before.indexOf(itemId);
      const on = place < 0;
      const without = (ids: string[]) => ids.filter((id) => id !== itemId);
      set({ favorites: on ? [...before, itemId] : without(before) });
      try {
        await write((to) => setFavorite(to, itemId, on));
      } catch (error) {
        // Only this one goes back: others may have changed meanwhile.
        const now = without(get().favorites);
        set({ favorites: on ? now : [...now.slice(0, place), itemId, ...now.slice(place)] });
        throw error;
      }
    },

    setMyWerd: async (itemIds) => {
      mustBeLoaded();
      const unique = [...new Set(itemIds)];
      set({ myWerd: unique });
      try {
        await write((to) => saveMyWerd(to, unique));
        savedWerd = unique;
      } catch (error) {
        // A later change stays: it is saved as a whole, right after this one.
        if (get().myWerd === unique) set({ myWerd: savedWerd });
        throw error;
      }
    },
  };
});
