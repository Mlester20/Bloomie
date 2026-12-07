// The log of one date, kept in step with what is stored.
import { useEffect, useState, useSyncExternalStore } from 'react';

import { createDayController } from './day-controller';
import { useDaySaver } from './day-saver-context';
import { useDayStore } from './day-store';
import { useRefreshOnReturn } from './use-today';

export function useDayLog(date: string) {
  const store = useDayStore();
  const saver = useDaySaver();
  const [controller] = useState(() => createDayController(store, saver, date));
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);

  useEffect(() => controller.connect(), [controller]);

  useEffect(() => {
    controller.setDate(date);
  }, [controller, date]);

  useRefreshOnReturn(controller.refresh);

  return { state, controller };
}
