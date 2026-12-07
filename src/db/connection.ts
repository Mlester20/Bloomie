// Internal to src/db. Code elsewhere only holds an opaque `Database` and calls repositories.
//
// One connection per database, and every statement goes through one queue, so nothing can
// slip into a running transaction. expo-sqlite's withExclusiveTransactionAsync is not used:
// it opens a second connection on which foreign keys are off.
//
// RULE: inside transaction(), use only the `tx` argument. Calling handleOf(db) there would
// wait for the transaction that is waiting for it, and deadlock.

import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

export type SqlValue = string | number | null;

export interface Executor {
  /** Runs SQL without parameters. Only for fixed schema and PRAGMA statements. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number; lastInsertRowId: number }>;
  getFirst<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  getAll<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
}

export interface Handle extends Executor {
  transaction<T>(work: (tx: Executor) => Promise<T>): Promise<T>;
  /**
   * For migrations that rebuild a table: a transaction with foreign keys off. They are switched
   * back on whatever happens. The work must run foreign_key_check itself before returning.
   */
  rebuildTransaction<T>(work: (tx: Executor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface Database {
  readonly name: string;
}

const handles = new WeakMap<Database, Handle>();

export function handleOf(db: Database): Handle {
  const handle = handles.get(db);
  if (!handle) throw new Error(`Database ${db.name} was not opened by openConnection`);
  return handle;
}

function direct(raw: SQLiteDatabase): Executor {
  return {
    exec: (sql) => raw.execAsync(sql),
    run: (sql, params = []) => raw.runAsync(sql, params),
    getFirst: <T>(sql: string, params: SqlValue[] = []) => raw.getFirstAsync<T>(sql, params),
    getAll: <T>(sql: string, params: SqlValue[] = []) => raw.getAllAsync<T>(sql, params),
  };
}

export async function openConnection(name: string): Promise<Database> {
  const raw = await openDatabaseAsync(name, { useNewConnection: true });
  try {
    await raw.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  } catch (error) {
    await raw.closeAsync();
    throw error;
  }

  const now = direct(raw);
  let tail: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task);
    // A failed task must not block the ones behind it.
    tail = result.catch(() => undefined);
    return result;
  }

  async function runTransaction<T>(work: (tx: Executor) => Promise<T>): Promise<T> {
    await raw.execAsync('BEGIN EXCLUSIVE');
    let open = true;
    const guard = () => {
      if (!open) throw new Error('This transaction has already finished');
    };
    const tx: Executor = {
      exec: async (sql) => (guard(), now.exec(sql)),
      run: async (sql, params) => (guard(), now.run(sql, params)),
      getFirst: async <R>(sql: string, params?: SqlValue[]) => (guard(), now.getFirst<R>(sql, params)),
      getAll: async <R>(sql: string, params?: SqlValue[]) => (guard(), now.getAll<R>(sql, params)),
    };

    try {
      const value = await work(tx);
      await raw.execAsync('COMMIT');
      return value;
    } catch (error) {
      // SQLite may already have rolled back; keep the original error either way.
      await raw.execAsync('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      open = false;
    }
  }

  async function runRebuild<T>(work: (tx: Executor) => Promise<T>): Promise<T> {
    // SQLite ignores this pragma inside a transaction, so it has to be set around it.
    try {
      await raw.execAsync('PRAGMA foreign_keys = OFF');
      return await runTransaction(work);
    } finally {
      await raw.execAsync('PRAGMA foreign_keys = ON');
    }
  }

  const db: Database = Object.freeze({ name });
  handles.set(db, {
    exec: (sql) => enqueue(() => now.exec(sql)),
    run: (sql, params) => enqueue(() => now.run(sql, params)),
    getFirst: <T>(sql: string, params?: SqlValue[]) => enqueue(() => now.getFirst<T>(sql, params)),
    getAll: <T>(sql: string, params?: SqlValue[]) => enqueue(() => now.getAll<T>(sql, params)),
    transaction: (work) => enqueue(() => runTransaction(work)),
    rebuildTransaction: (work) => enqueue(() => runRebuild(work)),
    close: () => enqueue(() => raw.closeAsync()),
  });
  return db;
}
