import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { msUntilNextDay, toLocalDate } from '@/domain/dates';

/** The current local date. Updates at midnight and when the app returns to the foreground. */
export function useToday(): string {
  const [today, setToday] = useState(() => toLocalDate(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setToday(toLocalDate(now));
      // Look at least once a minute, in case the phone's clock or time zone is changed.
      timer = setTimeout(update, Math.min(msUntilNextDay(now) + 100, 60_000));
    };
    update();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') update();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
}

/** Calls `refresh` (wrap it in useCallback) on focus and when the app returns to the foreground. */
export function useRefreshOnReturn(refresh: () => void) {
  useFocusEffect(
    useCallback(() => {
      refresh();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') refresh();
      });
      return () => subscription.remove();
    }, [refresh]),
  );
}
