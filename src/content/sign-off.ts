import type { SignOff } from '../../scripts/content/lib/merge';

/**
 * The owner's sign-off of the content review report. It records the SHA-256 of
 * both source files as reviewed; a later change to either source voids it.
 * Release builds (npm run content:release-check) require a valid sign-off, and no
 * more open review items of any kind than it accepts. Set on the owner's
 * instruction only, never on a tool's own initiative.
 *
 * Signed off by the owner on 2026-12-12: the weak narrations are removed (see
 * disputed.ts) and the remaining open items are accepted as they stand.
 */
export const SIGN_OFF: SignOff = {
  hisnSha256: 'ab07896af31e4806c05a59649f372e4a1f01e8f63807a43e13d2ef93dc751bfe',
  dorarSha256: 'f84875fb85262506520d98441ad64ee32d5131765a2b7eed57f9623afcf9d821',
  acceptedOpenItems: {
    'Dorar rows not confirmed as wording': 206,
    'Hisn items with containment or uncertain matches': 72,
    'Near-duplicate pairs not decided': 14,
    'Dispute proposals not decided': 0,
    'Count disagreements': 0,
    'Automatically detected verses not reviewed': 9,
    'Count notes that could not be read': 0,
    '"Cited earlier" references to resolve': 9,
    'Items without a reference': 3,
  },
};
