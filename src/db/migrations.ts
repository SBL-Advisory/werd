import { WAIT_FOR_LOCK } from './lock-wait';
import type { Database } from './types';

export type Migration = { version: number; description: string; sql: string };

/**
 * Append only. Never edit a migration that has shipped: add a new one.
 * Dates are stored as ISO 8601 strings in UTC.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: 'Settings, location and prayer calculation settings',
    sql: `
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE user_location (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        display_name TEXT NOT NULL,
        time_zone TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('device', 'manual')),
        updated_at TEXT NOT NULL
      );
      CREATE TABLE prayer_calculation_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        method_id TEXT NOT NULL,
        asr_method TEXT NOT NULL CHECK (asr_method IN ('standard', 'hanafi')),
        high_latitude_rule TEXT NOT NULL,
        adjustments_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    description: 'Name a location after a bundled city',
    sql: `
      ALTER TABLE user_location ADD COLUMN city_id INTEGER;
      ALTER TABLE user_location ADD COLUMN country_code TEXT;
      ALTER TABLE user_location ADD COLUMN display_name_ar TEXT;
    `,
  },
  {
    version: 3,
    description: 'Azkar progress, favorites and My Werd',
    sql: `
      CREATE TABLE azkar_progress (
        day TEXT NOT NULL,
        list_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        count INTEGER NOT NULL CHECK (count >= 0),
        PRIMARY KEY (day, list_id, item_id)
      );
      CREATE TABLE favorites (
        item_id TEXT PRIMARY KEY NOT NULL,
        added_at TEXT NOT NULL
      );
      CREATE TABLE my_werd (
        item_id TEXT PRIMARY KEY NOT NULL,
        position INTEGER NOT NULL
      );
    `,
  },
  {
    version: 4,
    description: "The widgets' colour becomes the colour of the whole app",
    sql: `
      UPDATE app_settings SET key = 'color' WHERE key = 'widgetColor';
    `,
  },
  {
    version: 5,
    description: 'Azkar counts by the round of the day',
    // Which round an earlier count was made in is not known here. They are marked,
    // and the app gives them to the present round when it first reads them.
    sql: `
      CREATE TABLE azkar_rounds (
        day TEXT NOT NULL,
        list_id TEXT NOT NULL,
        part TEXT NOT NULL,
        item_id TEXT NOT NULL,
        count INTEGER NOT NULL CHECK (count >= 0),
        PRIMARY KEY (day, list_id, part, item_id)
      );
      INSERT INTO azkar_rounds (day, list_id, part, item_id, count)
        SELECT day, list_id, 'whole-day', item_id, count FROM azkar_progress;
      DROP TABLE azkar_progress;
      ALTER TABLE azkar_rounds RENAME TO azkar_progress;
    `,
  },
  {
    version: 6,
    description: "The phone's own time zone when the location was saved",
    sql: `
      ALTER TABLE user_location ADD COLUMN phone_time_zone TEXT;
    `,
  },
];

export const LATEST_VERSION = MIGRATIONS.at(-1)?.version ?? 0;

export async function currentVersion(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Brings the database to the latest version. Each migration runs in its own transaction. */
export async function migrate(db: Database, migrations: Migration[] = MIGRATIONS): Promise<number> {
  await db.execAsync(`${WAIT_FOR_LOCK}; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`);
  const from = await currentVersion(db);
  const latest = migrations.at(-1)?.version ?? 0;
  if (from > latest) {
    throw new Error(`Database version ${from} is newer than this app (${latest})`);
  }
  for (const migration of migrations) {
    if (migration.version <= from) continue;
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
  return currentVersion(db);
}

let last: Promise<unknown> = Promise.resolve();

/**
 * Migrates the app's database, for everything that opens it. The app and the
 * background task can start side by side on one connection, where a second
 * migration would land inside the first one's transaction. So they take turns:
 * the later one waits, and finds nothing left to do, or tries again what failed.
 */
export function migrateOnce(db: Database): Promise<number> {
  const run = last.then(() => migrate(db));
  last = run.catch(() => undefined);
  return run;
}
