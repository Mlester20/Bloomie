import { handleOf, openConnection, type Database } from './connection';
import { migrate } from './migrations';

export type { Database };

/** Opens a database and brings its schema up to date. */
export async function openDatabase(name: string): Promise<Database> {
  const db = await openConnection(name);
  try {
    await migrate(db);
  } catch (error) {
    await closeDatabase(db).catch(() => undefined);
    throw error;
  }
  return db;
}

export function closeDatabase(db: Database): Promise<void> {
  return handleOf(db).close();
}
