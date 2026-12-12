import { DatabaseSync } from 'node:sqlite';

import type { Database, SqlValue } from '@/db/types';

/** The app's Database interface over Node's built-in SQLite, for tests. */
export function memoryDatabase(): Database & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    execAsync: async (source) => {
      raw.exec(source);
    },
    runAsync: async (source, ...params: SqlValue[]) => raw.prepare(source).run(...params),
    getFirstAsync: async <T>(source: string, ...params: SqlValue[]) =>
      (raw.prepare(source).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(source: string, ...params: SqlValue[]) =>
      raw.prepare(source).all(...params) as T[],
    // Node's SQLite has one connection; tests run statements one at a time.
    withExclusiveTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task({
          runAsync: async (source, ...params: SqlValue[]) => raw.prepare(source).run(...params),
        });
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
