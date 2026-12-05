// Where the profile is kept. The web variant (profile-store.web.ts) only holds it in memory.
import { useMemo } from 'react';

import { useDatabase } from '@/db/provider';
import { getProfile, saveProfile, type Profile } from '@/db/repositories/profile';
import { deleteAllData } from '@/db/repositories/reset';

export function useProfileStore() {
  const db = useDatabase();
  return useMemo(
    () => ({
      load: (): Promise<Profile | null> => getProfile(db),
      save: (profile: Profile): Promise<void> => saveProfile(db, profile, Date.now()),
      deleteAll: (): Promise<void> => deleteAllData(db),
    }),
    [db],
  );
}
