/**
 * Review decisions on proposed disputed items.
 *
 * The pipeline proposes a dispute when a Dorar row that names a narration as weak
 * or not authentic quotes a zikr's wording, and when a zikr's own row does so. A
 * confirmed proposal removes the zikr from the app: from the library and from every
 * list (the owner's decision of 2026-12-12), together with the source rows merged
 * into it as the same wording. A rejected one keeps it. Proposals not yet decided
 * keep the zikr where it is, and block the release (npm run content:release-check)
 * unless the owner's sign-off accepts them. A decision that no proposal stands
 * behind any more stops the build.
 */
export type DisputeDecision = {
  /** The zikr's source ID, dorar-<row_id> or hisn-<chapter>-<position>. */
  itemId: string;
  /** The row that names the narration as weak or not authentic: a Dorar row, or the zikr's own. */
  dorarRow: string;
  decision: 'confirmed' | 'rejected';
};

// All confirmed by the owner on 2026-12-12. On 2026-12-31 the owner looked again at
// those with thin grounds, set the ones to bring back to rejected, and decided on
// the azkar whose own row holds a weakness phrase (the last lines).
export const DISPUTE_DECISIONS: DisputeDecision[] = [
  { itemId: 'hisn-130-4', dorarRow: 'dorar-227', decision: 'rejected' },
  { itemId: 'hisn-130-11', dorarRow: 'dorar-227', decision: 'confirmed' },
  { itemId: 'hisn-34-2', dorarRow: 'dorar-316', decision: 'rejected' },
  { itemId: 'hisn-41-2', dorarRow: 'dorar-316', decision: 'rejected' },
  { itemId: 'dorar-222', dorarRow: 'dorar-344', decision: 'rejected' },
  { itemId: 'dorar-224', dorarRow: 'dorar-344', decision: 'rejected' },
  { itemId: 'hisn-9-1', dorarRow: 'dorar-344', decision: 'rejected' },
  { itemId: 'hisn-10-1', dorarRow: 'dorar-352', decision: 'confirmed' },
  { itemId: 'dorar-222', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'dorar-223', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'dorar-625', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'hisn-25-7', dorarRow: 'dorar-472', decision: 'confirmed' },
  { itemId: 'hisn-27-19', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'hisn-27-20', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'hisn-130-2', dorarRow: 'dorar-472', decision: 'rejected' },
  { itemId: 'dorar-222', dorarRow: 'dorar-473', decision: 'rejected' },
  { itemId: 'dorar-223', dorarRow: 'dorar-473', decision: 'rejected' },
  { itemId: 'dorar-625', dorarRow: 'dorar-473', decision: 'rejected' },
  { itemId: 'hisn-25-7', dorarRow: 'dorar-473', decision: 'confirmed' },
  { itemId: 'hisn-27-19', dorarRow: 'dorar-473', decision: 'rejected' },
  { itemId: 'hisn-27-20', dorarRow: 'dorar-473', decision: 'rejected' },
  { itemId: 'dorar-543', dorarRow: 'dorar-538', decision: 'rejected' },
  { itemId: 'hisn-68-1', dorarRow: 'dorar-584', decision: 'confirmed' },
  { itemId: 'dorar-222', dorarRow: 'dorar-638', decision: 'rejected' },
  { itemId: 'dorar-286', dorarRow: 'dorar-638', decision: 'confirmed' },
  { itemId: 'hisn-27-7', dorarRow: 'dorar-638', decision: 'rejected' },
  { itemId: 'hisn-27-8', dorarRow: 'dorar-638', decision: 'confirmed' },
  { itemId: 'hisn-27-10', dorarRow: 'dorar-638', decision: 'confirmed' },
  { itemId: 'hisn-6-1', dorarRow: 'dorar-644', decision: 'rejected' },
  { itemId: 'hisn-30-1', dorarRow: 'dorar-675', decision: 'confirmed' },
  { itemId: 'hisn-1-3', dorarRow: 'dorar-676', decision: 'confirmed' },
  { itemId: 'dorar-222', dorarRow: 'dorar-732', decision: 'rejected' },
  { itemId: 'dorar-666', dorarRow: 'dorar-732', decision: 'rejected' },
  { itemId: 'hisn-1-2', dorarRow: 'dorar-732', decision: 'rejected' },
  { itemId: 'hisn-25-7', dorarRow: 'dorar-732', decision: 'confirmed' },
  { itemId: 'hisn-98-1', dorarRow: 'dorar-732', decision: 'confirmed' },
  { itemId: 'hisn-83-1', dorarRow: 'dorar-767', decision: 'confirmed' },
  { itemId: 'hisn-67-1', dorarRow: 'dorar-858', decision: 'confirmed' },
  { itemId: 'hisn-2-1', dorarRow: 'dorar-895', decision: 'rejected' },
  { itemId: 'hisn-70-1', dorarRow: 'dorar-895', decision: 'confirmed' },
  { itemId: 'hisn-3-1', dorarRow: 'dorar-896', decision: 'confirmed' },
  { itemId: 'hisn-91-1', dorarRow: 'dorar-903', decision: 'confirmed' },
  { itemId: 'hisn-41-1', dorarRow: 'dorar-915', decision: 'confirmed' },
  { itemId: 'hisn-43-1', dorarRow: 'dorar-916', decision: 'confirmed' },
  { itemId: 'hisn-34-1', dorarRow: 'dorar-919', decision: 'confirmed' },
  // Stored as one with hisn-34-2 and hisn-41-2, which the owner brought back.
  { itemId: 'dorar-316', dorarRow: 'dorar-316', decision: 'rejected' },
  { itemId: 'dorar-344', dorarRow: 'dorar-344', decision: 'rejected' },
  { itemId: 'dorar-538', dorarRow: 'dorar-538', decision: 'confirmed' },
  { itemId: 'dorar-639', dorarRow: 'dorar-639', decision: 'rejected' },
  { itemId: 'dorar-805', dorarRow: 'dorar-805', decision: 'rejected' },
  { itemId: 'hisn-46-1', dorarRow: 'hisn-46-1', decision: 'rejected' },
];
