import type { CollectionId } from '@/features/azkar/domain/schema';

/**
 * The default daily lists, defined by where their azkar sit in the sources.
 * Dorar pages are its page_id values, Hisn chapters its chapter numbers.
 * Items keep source order: Dorar first, then Hisn items Dorar does not have.
 * Azkar removed as weak narrations never appear here (see disputed.ts).
 */
export const COLLECTION_SOURCES: Record<
  CollectionId,
  { dorarPages: number[]; hisnChapters: number[] }
> = {
  'morning-evening': { dorarPages: [343], hisnChapters: [27] },
  sleep: { dorarPages: [355], hisnChapters: [28] },
  waking: { dorarPages: [357, 362], hisnChapters: [1] },
  'after-prayer': { dorarPages: [284], hisnChapters: [25] },
};
