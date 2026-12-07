// The next period, estimated from completed cycles. Cycle starts and period lengths come from
// the database views.
import { addDays } from './dates';

export interface CycleRecord {
  startDate: string;
  periodLength: number;
  /** null for the current cycle. */
  cycleLength: number | null;
}

export type Prediction =
  | { status: 'estimate'; startDate: string; endDate: string }
  /** Fewer than 2 completed cycles. */
  | { status: 'not-enough' }
  /** The predicted days went by and no new period was logged. */
  | { status: 'passed' };

const MIN_CYCLES = 2;
const MAX_CYCLES = 6;

const average = (values: number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

/** `periods` oldest first. `today` is the phone's date, not a date selected on screen. */
export function predictNextPeriod(periods: CycleRecord[], today: string): Prediction {
  // The current period has no cycle length yet and may still be going on, so it is left out.
  const completed = periods.flatMap(({ cycleLength, periodLength }) =>
    cycleLength === null ? [] : [{ cycleLength, periodLength }],
  );
  if (completed.length < MIN_CYCLES) return { status: 'not-enough' };

  const recent = completed.slice(-MAX_CYCLES);
  const latest = periods[periods.length - 1];
  const startDate = addDays(latest.startDate, average(recent.map((cycle) => cycle.cycleLength)));
  const endDate = addDays(startDate, average(recent.map((cycle) => cycle.periodLength)) - 1);

  return today > endDate ? { status: 'passed' } : { status: 'estimate', startDate, endDate };
}
