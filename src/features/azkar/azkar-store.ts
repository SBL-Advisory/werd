import { create } from 'zustand';

import {
  loadDayProgress,
  loadFavorites,
  loadMyWerd,
  pruneProgress,
  resetList,
  saveCount,
  saveMyWerd,
  setFavorite,
  PROGRESS_KEEP_DAYS,
  type DayProgress,
} from '@/db/azkar-repository';
import type { Database } from '@/db/types';
import { addDays, dateKey, type CalendarDate } from '@/features/prayer/domain/zoned-date';

type AzkarState = {
  /** The day progress belongs to, as an ISO date in the location's zone. */
  day: string | null;
  progress: DayProgress;
  favorites: string[];
  myWerd: string[];
  /** Loads the personal lists and the day's progress; called again when the day changes. */
  load(day: CalendarDate): Promise<void>;
  /** Counts one repetition, up to the target. True when this one reached it. */
  count(listId: string, itemId: string, target: number): boolean;
  reset(listId: string): Promise<void>;
  toggleFavorite(itemId: string): Promise<void>;
  /** Replaces My Werd's order, for adding, removing and moving items. */
  setMyWerd(itemIds: string[]): Promise<void>;
};

let database: Database | null = null;

/** My Werd saves run one after another, so quick edits land in the order made. */
let werdQueue: Promise<unknown> = Promise.resolve();

/**
 * Connects the store to the database it saves to. Attaching again (the
 * database was reopened) forgets the loaded day, so it is read again.
 */
export function attachAzkarDatabase(db: Database): void {
  if (database === db) return;
  database = db;
  useAzkar.setState({ day: null });
}

function db(): Database {
  if (!database) throw new Error('Azkar store used before the database was attached');
  return database;
}

export const useAzkar = create<AzkarState>((set, get) => ({
  day: null,
  progress: {},
  favorites: [],
  myWerd: [],

  load: async (date) => {
    const day = dateKey(date);
    await pruneProgress(db(), dateKey(addDays(date, -PROGRESS_KEEP_DAYS)));
    const [progress, favorites, myWerd] = await Promise.all([
      loadDayProgress(db(), day),
      loadFavorites(db()),
      loadMyWerd(db()),
    ]);
    set({ day, progress, favorites, myWerd });
  },

  count: (listId, itemId, target) => {
    const { day, progress } = get();
    if (!day) return false;
    const current = progress[listId]?.[itemId] ?? 0;
    if (current >= target) return false;
    const next = current + 1;
    // Shown at once; a lost save only loses a count, which the reader can redo.
    set({ progress: { ...progress, [listId]: { ...progress[listId], [itemId]: next } } });
    saveCount(db(), day, listId, itemId, next).catch((error: unknown) =>
      console.warn('Azkar progress could not be saved', error),
    );
    return next === target;
  },

  reset: async (listId) => {
    const { day, progress } = get();
    if (!day) return;
    await resetList(db(), day, listId);
    const { [listId]: _cleared, ...rest } = progress;
    set({ progress: rest });
  },

  toggleFavorite: async (itemId) => {
    const before = get().favorites;
    const on = !before.includes(itemId);
    set({ favorites: on ? [...before, itemId] : before.filter((id) => id !== itemId) });
    try {
      await setFavorite(db(), itemId, on);
    } catch (error) {
      set({ favorites: before });
      throw error;
    }
  },

  setMyWerd: async (itemIds) => {
    const before = get().myWerd;
    const unique = [...new Set(itemIds)];
    set({ myWerd: unique });
    const saved = werdQueue.then(() => saveMyWerd(db(), unique));
    werdQueue = saved.catch(() => undefined);
    try {
      await saved;
    } catch (error) {
      set({ myWerd: before });
      throw error;
    }
  },
}));
