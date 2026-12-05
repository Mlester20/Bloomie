// Web is a layout preview only: nothing is saved, and a reload starts again.
// This must not import anything that loads expo-sqlite.
import type { Profile } from '@/db/repositories/profile';

let saved: Profile | null = null;

const store = {
  load: async (): Promise<Profile | null> => saved,
  save: async (profile: Profile): Promise<void> => {
    saved = { ...profile, nickname: profile.nickname.trim() };
  },
  deleteAll: async (): Promise<void> => {
    saved = null;
  },
};

export function useProfileStore() {
  return store;
}
