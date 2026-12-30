import {
  AzkarBundleSchema,
  type AzkarBundle,
  type LibraryNode,
  type Zikr,
} from '../../../src/features/azkar/domain/schema';
import { verseKey, type Quran } from './quran';
import { assertSegmentsRejoin } from './segments';
import type { Review } from './merge';

/** Problems that make a bundle wrong. Any of them fails the build. */
export function validateBundle(bundle: AzkarBundle, quran?: Pick<Quran, 'uthmani'>): string[] {
  const errors: string[] = [];
  const parsed = AzkarBundleSchema.safeParse(bundle);
  if (!parsed.success) errors.push(`Schema: ${parsed.error.message}`);

  const ids = new Set<string>();
  for (const item of bundle.items) {
    if (ids.has(item.id)) errors.push(`Duplicate item ID ${item.id}`);
    ids.add(item.id);
    try {
      assertSegmentsRejoin(item.arabic, item.segments);
    } catch (e) {
      errors.push(`${item.id}: ${(e as Error).message}`);
    }
    if (quran) {
      for (const v of item.verses) {
        if (quran.uthmani.get(verseKey(v)) !== v.text) {
          errors.push(`${item.id}: verse ${verseKey(v)} is not byte-identical to Tanzil`);
        }
      }
    }
  }

  for (const c of bundle.collections) {
    for (const id of c.itemIds) {
      if (!ids.has(id)) errors.push(`Collection ${c.id} lists unknown item ${id}`);
    }
  }

  const placed = new Set<string>();
  const walk = (nodes: LibraryNode[]) => {
    for (const n of nodes) {
      for (const id of n.itemIds) {
        if (!ids.has(id)) errors.push(`Library node ${n.id} lists unknown item ${id}`);
        placed.add(id);
      }
      walk(n.children);
    }
  };
  walk(bundle.library);
  for (const id of ids) if (!placed.has(id)) errors.push(`Item ${id} is not placed in the library`);
  return errors;
}

/**
 * The review items still open, by kind, each named by its IDs. A release needs
 * the owner's sign-off for every one of them.
 */
export function openItems(review: Review): Record<string, string[]> {
  const pairs = (list: { a: string; b: string }[]) => list.map((p) => `${p.a}|${p.b}`);
  const pending = review.disputeProposals.filter((p) => p.decision === 'pending');
  return {
    'Dorar rows not confirmed as wording': review.unconfirmedWording.map((r) => r.id),
    'Hisn items with containment or uncertain matches': review.hisnMatches
      .filter(
        (m) =>
          m.kind === 'containment' || m.kind === 'uncertain' || (m.kind === 'near' && !m.mutual),
      )
      .map((m) => `${m.id}|${m.otherId}`),
    'Near-duplicate pairs not decided': pairs(review.crossNearPairs),
    'Dispute proposals not decided': pending
      .filter((p) => p.itemId !== p.dorarRow)
      .map((p) => `${p.itemId}|${p.dorarRow}`),
    'Azkar whose own row holds a weakness phrase, not decided': pending
      .filter((p) => p.itemId === p.dorarRow)
      .map((p) => p.itemId),
    'Removed azkar to decide again': review.removedToRecheck.map((r) => r.itemId),
    'Count disagreements': review.countDisagreements.map((c) => c.id),
    'Automatically detected verses not reviewed': review.autoVerses.map((v) => `${v.id}|${v.refs}`),
    'Count notes that could not be read': review.unreadCounts.map((u) => u.id),
    'Azkar that say how often, without a count': review.possibleCounts.map((c) => c.id),
    '"Cited earlier" references to resolve': review.citedEarlier,
    'Items without a reference': review.missingReferences,
  };
}

/** How many review items of each kind are still open. */
export function pendingReview(review: Review): Record<string, number> {
  return Object.fromEntries(Object.entries(openItems(review)).map(([k, ids]) => [k, ids.length]));
}

/**
 * A hash over everything the owner signs off: each zikr with its text, count,
 * merged rows, verses and references, the lists, the library, and the review
 * items still open. Any change to one of them gives another hash.
 */
export function approvalHash(
  bundle: Pick<AzkarBundle, 'sources' | 'quran' | 'items' | 'collections' | 'library'>,
  review: Review,
  hash: (text: string) => string,
): string {
  const { sources, quran, collections, library } = bundle;
  const items = withoutEnglish(bundle.items);
  return hash(
    JSON.stringify({ sources, quran, items, collections, library, open: openItems(review) }),
  );
}

/**
 * The azkar as they ship. The English translation's rights holder is not
 * known, so it stays with the pipeline and never reaches a phone.
 */
export function withoutEnglish(items: Zikr[]): Zikr[] {
  return items.map((item) => ({ ...item, english: null }));
}

/** What must never reach a phone. Checked on the very object that is written. */
export function shippingErrors(bundle: AzkarBundle): string[] {
  return bundle.items
    .filter((item) => item.english !== null)
    .map((item) => `${item.id}: holds an English translation, which may not ship`);
}
