import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';

import { ErrorScreen } from '@/components/error-screen';
import type { Profile } from '@/db/repositories/profile';
import { toLocalDate } from '@/domain/dates';

import { useProfileStore } from './profile-store';

type ProfileValue = {
  profile: Profile | null;
  save: (nickname: string, ageYears: number) => Promise<void>;
  deleteAll: () => Promise<void>;
};

const ProfileContext = createContext<ProfileValue | null>(null);

export function useProfile(): ProfileValue {
  const value = use(ProfileContext);
  if (!value) throw new Error('useProfile needs ProfileProvider');
  return value;
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; profile: Profile | null }
  | { status: 'error'; detail: string };

/** Renders its children only once it knows whether there is a profile. */
export function ProfileProvider({ children }: PropsWithChildren) {
  const store = useProfileStore();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    store.load().then(
      (profile) => active && setState({ status: 'ready', profile }),
      (error: unknown) => active && setState({ status: 'error', detail: String(error) }),
    );
    return () => {
      active = false;
    };
  }, [store, attempt]);

  const current = state.status === 'ready' ? state.profile : null;

  const save = useCallback(
    async (nickname: string, ageYears: number) => {
      // The recorded date moves only when the age itself changes.
      const ageRecordedOn =
        current && current.ageYears === ageYears ? current.ageRecordedOn : toLocalDate(new Date());
      await store.save({ nickname, ageYears, ageRecordedOn });
      setState({ status: 'ready', profile: await store.load() });
    },
    [store, current],
  );

  const deleteAll = useCallback(async () => {
    await store.deleteAll();
    setState({ status: 'ready', profile: null });
  }, [store]);

  if (state.status === 'loading') return null;

  // A failed read is not "no profile": showing onboarding here could overwrite it.
  if (state.status === 'error') {
    return (
      <ErrorScreen
        title="Bloomi could not read your profile"
        message="Nothing has been deleted."
        detail={state.detail}
        onRetry={() => {
          setState({ status: 'loading' });
          setAttempt((count) => count + 1);
        }}
      />
    );
  }

  return <ProfileContext value={{ profile: state.profile, save, deleteAll }}>{children}</ProfileContext>;
}
