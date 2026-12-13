/**
 * Review decisions on proposed disputed items.
 *
 * The pipeline proposes a dispute when a Dorar row that names a narration as weak
 * or not authentic quotes a zikr's wording. A zikr is flagged disputed only once
 * its proposal is confirmed here: it then stays in the library with both sources'
 * references and leaves the default daily lists. This is a product default, not a
 * ruling. Proposals not yet decided keep the zikr where it is, and block the
 * release (npm run content:release-check) until each one is decided.
 */
export type DisputeDecision = {
  /** The zikr's source ID, dorar-<row_id> or hisn-<chapter>-<position>. */
  itemId: string;
  /** The Dorar row that names the narration as weak or not authentic. */
  dorarRow: string;
  decision: 'confirmed' | 'rejected';
};

export const DISPUTE_DECISIONS: DisputeDecision[] = [];
