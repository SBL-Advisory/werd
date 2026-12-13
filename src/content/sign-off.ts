import type { SignOff } from '../../scripts/content/lib/merge';

/**
 * The owner's sign-off of the content review report. It records the SHA-256 of
 * both source files as reviewed; a later change to either source voids it.
 * Release builds (npm run content:release-check) require a valid sign-off and no
 * open review items. Set by the owner only, never by a tool.
 */
export const SIGN_OFF: SignOff = null;
