// Read-only: these views are calculated from daily_logs, never stored.
import { handleOf, type Database } from '../connection';

export interface Period {
  startDate: string;
  endDate: string;
  periodLength: number;
  /** null for the current cycle. */
  nextStartDate: string | null;
  cycleLength: number | null;
}

export async function listPeriodDays(db: Database): Promise<string[]> {
  const rows = await handleOf(db).getAll<{ date: string }>(
    'SELECT log_date AS date FROM period_days ORDER BY log_date',
  );
  return rows.map((row) => row.date);
}

export async function listCycleStarts(db: Database): Promise<string[]> {
  const rows = await handleOf(db).getAll<{ date: string }>(
    'SELECT start_date AS date FROM cycle_starts ORDER BY start_date',
  );
  return rows.map((row) => row.date);
}

export function listPeriods(db: Database): Promise<Period[]> {
  return handleOf(db).getAll<Period>(
    `SELECT start_date AS startDate, end_date AS endDate, period_length AS periodLength,
       next_start_date AS nextStartDate, cycle_length AS cycleLength
     FROM periods ORDER BY start_date`,
  );
}
