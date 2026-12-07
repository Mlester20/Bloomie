// Keeps the Today screen on the current date and in step with what is stored.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { msUntilNextDay, toLocalDate } from '@/domain/dates';

import { createDayController } from './day-controller';
import { useDayStore } from './day-store';

/** The current local date. Updates at midnight and when the app returns to the foreground. */
function useToday(): string {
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

export function useTodayLog() {
  const store = useDayStore();
  const today = useToday();
  const [controller] = useState(() => createDayController(store, today));
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);

  useEffect(() => {
    controller.setDate(today);
  }, [controller, today]);

  useFocusEffect(
    useCallback(() => {
      controller.refresh();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') controller.refresh();
      });
      return () => subscription.remove();
    }, [controller]),
  );

  return { today, state, controller };
}
