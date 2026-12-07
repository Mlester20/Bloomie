import { addDays, addMonths, startOfMonth, weekdayOf } from './dates';

/** The weeks (Sunday first) that cover a month, including days of the months around it. */
export function monthGrid(month: string): string[][] {
  const first = startOfMonth(month);
  const last = addDays(addMonths(first, 1), -1);
  const weeks: string[][] = [];
  for (let day = addDays(first, -weekdayOf(first)); day <= last; day = addDays(day, 7)) {
    weeks.push([0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(day, offset)));
  }
  return weeks;
}

/** The date selected after moving to a month: today if it is in it, otherwise the 1st. */
export function selectionForMonth(month: string, today: string): string {
  return startOfMonth(today) === startOfMonth(month) ? today : startOfMonth(month);
}
