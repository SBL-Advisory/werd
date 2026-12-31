/**
 * How long a write waits for another connection to finish its own, in
 * milliseconds. SQLite otherwise fails at once with "database is locked".
 * After it the write fails as before: a count stays on screen but is not
 * stored, and a favorite or a setting goes back with a message. Kept small
 * because the connection does nothing else while it waits.
 */
export const LOCK_WAIT_MS = 1000;

/** Set on each connection: SQLite does not keep it in the database. */
export const WAIT_FOR_LOCK = `PRAGMA busy_timeout = ${LOCK_WAIT_MS}`;
