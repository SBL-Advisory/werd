import type { SignOff } from '../../scripts/content/lib/merge';

/**
 * The owner's sign-off of the content review report. It records the SHA-256 of
 * both source files as reviewed, how many review items of each kind were
 * accepted as still open, and one hash of all the content approved
 * (approvalHash): the azkar with their texts, counts, merged rows and
 * references, the lists, the library and the open items. A change to any of
 * them voids it.
 *
 * Release builds (npm run content:release-check and the gate in app.config.ts)
 * require a valid sign-off. It is set by the owner, or on the owner's
 * instruction, and never on a tool's own initiative. The report ends with the
 * lines to put here; the steps are under "Signing off" in
 * docs/CONTENT_SOURCES.md.
 *
 * Signed off by the owner on 2026-12-31, with the decisions of that day in
 * disputed.ts and owner-counts.ts. The remaining open items are accepted as they
 * stand. Null means not signed off.
 */
export const SIGN_OFF: SignOff = {
  hisnSha256: 'ab07896af31e4806c05a59649f372e4a1f01e8f63807a43e13d2ef93dc751bfe',
  dorarSha256: 'f84875fb85262506520d98441ad64ee32d5131765a2b7eed57f9623afcf9d821',
  acceptedOpenItems: {
    'Dorar rows not confirmed as wording': 206,
    'Hisn items with containment or uncertain matches': 71,
    'Near-duplicate pairs not decided': 14,
    'Dispute proposals not decided': 0,
    'Azkar whose own row holds a weakness phrase, not decided': 0,
    'Removed azkar to decide again': 3,
    'Count disagreements': 0,
    'Automatically detected verses not reviewed': 9,
    'Count notes that could not be read': 0,
    'Azkar that say how often, without a count': 0,
    '"Cited earlier" references to resolve': 9,
    'Items without a reference': 3,
  },
  approvedSha256: 'b50648b98772615c8162c3f325d92ab6c290e0431ad47c873bff868f1f635e74',
};
