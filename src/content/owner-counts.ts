/**
 * How many taps the reader's counter asks for, where the owner decided it, by
 * stored ID. These are azkar whose own sentence, or only whose evidence, says
 * how often, while the source has no count note or bracket to take a number
 * from (those are in bracket-counts.ts). The text shown does not change.
 *
 * 1 keeps the single tap: the question was asked and answered. Set by the
 * owner, or on the owner's instruction, never on a tool's own initiative. An
 * entry that answers no open question stops the build.
 */
export const OWNER_COUNTS: Record<string, number> = {
  // Decided by the owner on 2026-12-31.
  'dorar-260': 100,
  'dorar-363': 2,
  'dorar-365': 1,
  'dorar-633': 3,
  'dorar-682': 1,
  'dorar-862': 1,
  'hisn-33-1': 3,
  'hisn-84-1': 100,
  'hisn-124-1': 7,
  'hisn-129-1': 1,
  'hisn-129-6': 100,
  'hisn-130-1': 100,
};
