// Local calendar dates as YYYY-MM-DD text.
// Never build these with toISOString(): it converts to UTC and can shift the day.

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/** The calendar date of a moment, in the phone's time zone. */
export function toLocalDate(moment: Date): string {
  return `${pad(moment.getFullYear(), 4)}-${pad(moment.getMonth() + 1, 2)}-${pad(moment.getDate(), 2)}`;
}

// Day arithmetic is done in UTC on the calendar parts, so daylight saving cannot affect it.
function toUtcDay(date: string): number {
  const match = PATTERN.exec(date);
  if (match) {
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const utc = new Date(0);
    utc.setUTCFullYear(year, month - 1, day);
    // An impossible date such as 02-30 rolls over into the next month.
    if (utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day) {
      return Math.round(utc.getTime() / MS_PER_DAY);
    }
  }
  throw new RangeError(`Not a real YYYY-MM-DD date: ${date}`);
}

export function isValidLocalDate(date: string): boolean {
  try {
    toUtcDay(date);
    return true;
  } catch {
    return false;
  }
}

export function assertLocalDate(date: string): void {
  toUtcDay(date);
}

export function addDays(date: string, days: number): string {
  const utc = new Date((toUtcDay(date) + days) * MS_PER_DAY);
  return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1, 2)}-${pad(utc.getUTCDate(), 2)}`;
}

/** Whole days from `from` to `to`; negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return toUtcDay(to) - toUtcDay(from);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "Dec 5, 2026" */
export function formatDate(date: string): string {
  assertLocalDate(date);
  const [year, month, day] = date.split('-').map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function msUntilNextDay(moment: Date): number {
  const next = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate() + 1);
  return next.getTime() - moment.getTime();
}

/** "Dec 5" */
export function formatDayMonth(date: string): string {
  return formatDate(date).split(',')[0];
}

/** "December 2026" for any date in that month. */
export function formatMonth(date: string): string {
  assertLocalDate(date);
  const [year, month] = date.split('-').map(Number);
  return `${FULL_MONTHS[month - 1]} ${year}`;
}

/** 0 Sunday to 6 Saturday. */
export function weekdayOf(date: string): number {
  // Day 0 of the UTC count, 1970-01-01, was a Thursday.
  return (((toUtcDay(date) + 4) % 7) + 7) % 7;
}

export function startOfMonth(date: string): string {
  assertLocalDate(date);
  return `${date.slice(0, 7)}-01`;
}

/** The first day of the month `months` after (or before) the month of `date`. */
export function addMonths(date: string, months: number): string {
  assertLocalDate(date);
  const [year, month] = date.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  return `${pad(Math.floor(total / 12), 4)}-${pad((total % 12) + 1, 2)}-01`;
}

/** The moment (epoch ms) of a time of day, in minutes after midnight, on a local date. */
export function momentOf(date: string, minute: number): number {
  assertLocalDate(date);
  const [year, month, day] = date.split('-').map(Number);
  const moment = new Date(2000, 0, 1);
  moment.setFullYear(year, month - 1, day);
  moment.setHours(0, minute, 0, 0);
  return moment.getTime();
}

/** "8:00 PM" from minutes after midnight. */
export function formatClock(minute: number): string {
  const hour = Math.floor(minute / 60) % 24;
  return `${((hour + 11) % 12) + 1}:${pad(minute % 60, 2)} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "8:00 PM" for a moment, in the phone's time zone. */
export function formatTime(moment: number): string {
  const value = new Date(moment);
  return formatClock(value.getHours() * 60 + value.getMinutes());
}
