// Gives every screen the same saver, so unsaved changes survive leaving a screen.
import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';

import { useProfile } from '@/features/profile/profile-context';

import { createDaySaver, type DaySaver } from './day-saver';
import { useDayStore } from './day-store';

const DaySaverContext = createContext<DaySaver | null>(null);

export function DaySaverProvider({ children }: PropsWithChildren) {
  const store = useDayStore();
  const { profile } = useProfile();
  const [saver] = useState(() => createDaySaver(store.save));
  const deleted = profile === null;

  // After "Delete all data" a retry must not bring anything back.
  useEffect(() => {
    if (deleted) saver.clear();
  }, [saver, deleted]);

  return <DaySaverContext value={saver}>{children}</DaySaverContext>;
}

export function useDaySaver(): DaySaver {
  const saver = use(DaySaverContext);
  if (!saver) throw new Error('useDaySaver needs DaySaverProvider');
  return saver;
}

export function useUnsavedDates(): string[] {
  const saver = useDaySaver();
  return useSyncExternalStore(saver.subscribe, saver.getSnapshot, saver.getSnapshot).unsavedDates;
}
