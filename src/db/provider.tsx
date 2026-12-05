// Opens the real database at launch. The web variant (provider.web.tsx) has no database.
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { ErrorScreen } from '@/components/error-screen';

import { SCHEMA_VERSION } from './migrations';
import { openDatabase, type Database } from './open';

const DATABASE_NAME = 'bloomi.db';

const DatabaseContext = createContext<Database | null>(null);

// One connection for the life of the app.
let opening: Promise<Database> | null = null;

function openRealDatabase(): Promise<Database> {
  opening ??= openDatabase(DATABASE_NAME).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

export function useDatabase(): Database {
  const db = use(DatabaseContext);
  if (!db) throw new Error('useDatabase needs DatabaseProvider');
  return db;
}

export function DatabaseProvider({ children }: PropsWithChildren) {
  const [db, setDb] = useState<Database | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    openRealDatabase().then(
      (opened) => {
        if (__DEV__) console.log(`Bloomi database ready (schema version ${SCHEMA_VERSION})`);
        if (active) setDb(opened);
      },
      (reason: unknown) => {
        console.error('Bloomi database failed to open', reason);
        if (active) setError(String(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  // Never delete or recreate the database here: the data must survive a failure.
  if (error) {
    return (
      <ErrorScreen
        title="Bloomi could not open its data"
        message="Nothing has been deleted."
        detail={error}
        onRetry={() => {
          setError(null);
          setAttempt((count) => count + 1);
        }}
      />
    );
  }

  if (!db) return null;

  return <DatabaseContext value={db}>{children}</DatabaseContext>;
}
