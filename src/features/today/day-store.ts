// Where daily logs are kept. The web variant (day-store.web.ts) only holds them in memory.
import { useMemo } from 'react';

import { useDatabase } from '@/db/provider';
import { listPeriods } from '@/db/repositories/cycles';
import { getDailyLog, listSymptoms, saveDailyLog } from '@/db/repositories/daily-logs';

import type { DayStore } from './day-controller';

export function useDayStore(): DayStore {
  const db = useDatabase();
  return useMemo(
    () => ({
      async load(date) {
        const [log, periods, symptoms] = await Promise.all([
          getDailyLog(db, date),
          listPeriods(db),
          listSymptoms(db),
        ]);
        return { log, periods, symptoms };
      },
      save: (date, changes) => saveDailyLog(db, date, changes, Date.now()),
    }),
    [db],
  );
}
