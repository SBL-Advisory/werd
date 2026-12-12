import {
  AzkarBundleSchema,
  type AzkarBundle,
  type LibraryNode,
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

  const disputed = new Set(bundle.items.filter((i) => i.disputed).map((i) => i.id));
  for (const c of bundle.collections) {
    for (const id of c.itemIds) {
      if (!ids.has(id)) errors.push(`Collection ${c.id} lists unknown item ${id}`);
      if (disputed.has(id)) errors.push(`Collection ${c.id} lists disputed item ${id}`);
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

/** Review work still open. A release build requires every count to be zero and sign-off. */
export function pendingReview(review: Review): Record<string, number> {
  return {
    'Dorar rows not confirmed as wording': review.unconfirmedWording.length,
    'Hisn items with containment or uncertain matches': review.hisnMatches.filter(
      (m) => m.kind === 'containment' || m.kind === 'uncertain' || (m.kind === 'near' && !m.mutual),
    ).length,
    'Near-duplicate pairs not decided': review.crossNearPairs.length,
    'Dispute proposals not decided': review.disputeProposals.filter((p) => p.decision === 'pending')
      .length,
    'Count disagreements': review.countDisagreements.length,
    'Automatically detected verses not reviewed': review.autoVerses.length,
    'Count notes that could not be read': review.unreadCounts.length,
    '"Cited earlier" references to resolve': review.citedEarlier.length,
    'Items without a reference': review.missingReferences.length,
  };
}
