/**
 * Content decisions made in review. IDs only: dorar-<row_id> or hisn-<chapter>-<position>.
 * The pipeline proposes, these lists decide. See the review report in the private repo.
 */

/** Dorar rows the classifier could not confirm as wording, confirmed by review. */
export const CONFIRMED_WORDING: string[] = [];

/** Pairs to store as one zikr, beyond the exact and near-exact matches merged automatically. */
export const CONFIRMED_MERGES: [string, string][] = [];

/** Pairs that must stay separate even though they match closely. */
export const REJECTED_MERGES: [string, string][] = [];

/**
 * Near-duplicate pairs that are distinct on purpose, such as the morning and the
 * evening form of one zikr. Pairs not listed here stay on the review list.
 */
export const DISTINCT_PAIRS: [string, string][] = [];
