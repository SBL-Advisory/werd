import type { AzkarBundle, CollectionId, LibraryNode, Zikr } from './schema';
import { sourceName, targetCount } from './text';

/** The daily lists in the order they are shown. */
export const DAILY_LISTS: readonly CollectionId[] = [
  'waking',
  'morning-evening',
  'after-prayer',
  'sleep',
];

export const MY_WERD = 'my-werd';
export const FAVORITES = 'favorites';

/** A list the reader can open: a daily list, My Werd, favorites, or a library section. */
export type ListId = CollectionId | typeof MY_WERD | typeof FAVORITES | `library:${string}`;

export function isDailyList(id: string): id is CollectionId {
  return (DAILY_LISTS as readonly string[]).includes(id);
}

export function libraryListId(nodeId: string): ListId {
  return `library:${nodeId}`;
}

/** Items by ID, built once per bundle. */
const indexes = new WeakMap<AzkarBundle, Map<string, Zikr>>();

export function itemIndex(bundle: AzkarBundle): Map<string, Zikr> {
  let index = indexes.get(bundle);
  if (!index) {
    index = new Map(bundle.items.map((i) => [i.id, i]));
    indexes.set(bundle, index);
  }
  return index;
}

/** Finds a library section anywhere in the tree. */
export function findNode(nodes: LibraryNode[], id: string): LibraryNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNode(node.children, id);
    if (found) return found;
  }
  return null;
}

/** A section's title. The two top sections are the sources, shown by their names. */
export function nodeTitle(node: LibraryNode, language: 'ar' | 'en'): string {
  if (node.id === 'dorar' || node.id === 'hisn') return sourceName(node.id, language);
  return node.title;
}

type Personal = { myWerd: string[]; favorites: string[] };

/**
 * The azkar in a list, in order. IDs the bundle no longer has (after a
 * content update) are skipped rather than failing.
 */
export function listItems(bundle: AzkarBundle, id: string, personal: Personal): Zikr[] {
  const index = itemIndex(bundle);
  let ids: string[];
  if (id === MY_WERD) ids = personal.myWerd;
  else if (id === FAVORITES) ids = personal.favorites;
  else if (id.startsWith('library:')) ids = findNode(bundle.library, id.slice(8))?.itemIds ?? [];
  else ids = bundle.collections.find((c) => c.id === id)?.itemIds ?? [];
  return ids.flatMap((itemId) => {
    const item = index.get(itemId);
    return item ? [item] : [];
  });
}

export type Progress = Record<string, number>;

/** How far through a list the reader is: items finished out of all items. */
export function listProgress(items: Zikr[], progress: Progress): { done: number; total: number } {
  const done = items.filter((i) => (progress[i.id] ?? 0) >= targetCount(i)).length;
  return { done, total: items.length };
}
