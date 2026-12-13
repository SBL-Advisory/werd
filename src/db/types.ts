export type SqlValue = string | number | null;

/**
 * The part of expo-sqlite's SQLiteDatabase the app uses. Tests provide the same
 * shape over Node's built-in SQLite.
 */
export type Database = {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlValue[]): Promise<unknown>;
  getFirstAsync<T>(source: string, ...params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SqlValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
  /**
   * A transaction on its own connection, so queries running at the same time
   * cannot fall inside it or roll it back.
   */
  withExclusiveTransactionAsync(
    task: (txn: Pick<Database, 'runAsync'>) => Promise<void>,
  ): Promise<void>;
};
