// Web is a preview target only: no database, and nothing here may import expo-sqlite.
import type { PropsWithChildren } from 'react';

import type { Database } from './open';

export function useDatabase(): Database {
  throw new Error('The database is not available on web');
}

export function DatabaseProvider({ children }: PropsWithChildren) {
  return children;
}
