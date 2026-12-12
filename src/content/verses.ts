/**
 * Verse ranges for items that name what to recite instead of quoting it, confirmed
 * in review. Items that quote complete verses are detected automatically.
 * Keys are item source IDs; values are inclusive ayah ranges.
 */
export const CONFIRMED_VERSES: Record<string, { surah: number; from: number; to: number }[]> = {};

/** Items whose automatically detected verses were checked in review. */
export const REVIEWED_VERSE_ITEMS: string[] = [];
