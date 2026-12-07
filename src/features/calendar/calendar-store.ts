// What the calendar reads. The web variant has no database views.
import { useMemo } from 'react';

import { useDatabase } from '@/db/provider';
import { listPeriodDays, listPeriods, type Period } from '@/db/repositories/cycles';
import { listDailyLogs, listSymptoms, type DailyLog, type Symptom } from '@/db/repositories/daily-logs';

export interface CalendarRecords {
  /** Only the days between `from` and `to` that have something logged. */
  logs: DailyLog[];
  periodDays: string[];
  /** All of them: cycle days and predictions look beyond the visible month. */
  periods: Period[];
  symptoms: Symptom[];
}

export interface CalendarStore {
  load(from: string, to: string): Promise<CalendarRecords>;
}

export function useCalendarStore(): CalendarStore {
  const db = useDatabase();
  return useMemo(
    () => ({
      async load(from, to) {
        const [logs, periodDays, periods, symptoms] = await Promise.all([
          listDailyLogs(db, from, to),
          listPeriodDays(db),
          listPeriods(db),
          listSymptoms(db),
        ]);
        return { logs, periodDays, periods, symptoms };
      },
    }),
    [db],
  );
}
