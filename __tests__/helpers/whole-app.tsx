import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import { migrate } from '@/db/migrations';
import type { Database } from '@/db/types';

import { memoryDatabase } from './node-sqlite';

type ProviderProps = PropsWithChildren<{ onInit?: (db: Database) => Promise<void> }>;

const DatabaseContext = createContext<Database | null>(null);

let current: Database = memoryDatabase();

/** The database the app under test opens. */
export const appDatabase = () => current;

/** Starts each test with a new, migrated database, or with one that behaves badly. */
export async function newDatabase(change: Partial<Database> = {}): Promise<Database> {
  const db = memoryDatabase();
  await migrate(db);
  current = { ...db, ...change };
  return current;
}

/** Stands in for expo-sqlite: children wait for onInit, and its failure is thrown in render. */
export const sqliteMock = {
  SQLiteProvider: function SQLiteProvider({ onInit, children }: ProviderProps) {
    const [state, setState] = useState<{ db?: Database; error?: Error }>({});
    useEffect(() => {
      const db = current;
      Promise.resolve(onInit?.(db)).then(
        () => setState({ db }),
        (error: Error) => setState({ error }),
      );
    }, [onInit]);
    if (state.error) throw state.error;
    if (!state.db) return null;
    return <DatabaseContext.Provider value={state.db}>{children}</DatabaseContext.Provider>;
  },
  useSQLiteContext: () => useContext(DatabaseContext)!,
  openDatabaseAsync: async () => current,
};
