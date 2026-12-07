// What to show about cycles. Which days are period days and cycle starts is decided by the
// database views (see db/migrations.ts); these functions only read the result.
import { daysBetween } from './dates';

export interface PeriodSpan {
  startDate: string;
  /** Last day counted in the period length. */
  endDate: string;
}

/** Days since the latest period start, plus 1. null when no period has started by `date`. */
export function cycleDay(periods: PeriodSpan[], date: string): number | null {
  let latest: string | null = null;
  for (const { startDate } of periods) {
    if (startDate <= date && (latest === null || startDate > latest)) latest = startDate;
  }
  return latest === null ? null : daysBetween(latest, date) + 1;
}

/** How the views treat a day that has flow. */
export type NewPeriodState =
  | 'marked-new'
  | 'marked-not-new-in-period'
  | 'marked-not-new-outside'
  | 'started'
  | 'in-period'
  | 'outside-period'
  | 'spotting-in-period'
  | 'spotting';

/** null when the day has no flow, so there is nothing to override. Pass the saved values. */
export function newPeriodState(
  periods: PeriodSpan[],
  date: string,
  flow: number | null,
  override: 0 | 1 | null,
): NewPeriodState | null {
  if (flow === null || flow < 1) return null;
  if (override === 1) return 'marked-new';

  // A day can be a period day and still be in no period, e.g. bleeding after a gap of more
  // than 3 days that is marked "not new", and the days that follow it.
  const inPeriod = periods.some((period) => period.startDate <= date && date <= period.endDate);
  if (override === 0) return inPeriod ? 'marked-not-new-in-period' : 'marked-not-new-outside';

  if (periods.some((period) => period.startDate === date)) return 'started';
  if (flow === 1) return inPeriod ? 'spotting-in-period' : 'spotting';
  return inPeriod ? 'in-period' : 'outside-period';
}
