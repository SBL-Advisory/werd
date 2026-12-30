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
 * Null: not signed off. The sign-off of 2026-12-12 covered only the number of
 * open items. It ended when the report began to show what that review could
 * not see (azkar removed or kept on grounds to look at again, and counts read
 * from brackets).
 */
export const SIGN_OFF: SignOff = null;
