// Dose rules (Project.md 6.1). No React and no database; the current time is an input.
import { addDays, formatClock, formatTime, momentOf, toLocalDate } from './dates';

export type Schedule = 'twice_daily' | 'once_daily';
/** 1 = first dose of the day (AM when twice daily), 2 = PM. Once daily uses 1 only. */
export type Slot = 1 | 2;
export type DoseKey = { date: string; slot: Slot };

export const SLOT_GAP_MINUTES = 720;
const HOUR_MS = 3_600_000;

const INTERVAL_MS: Record<Schedule, number> = {
  twice_daily: 12 * HOUR_MS,
  once_daily: 24 * HOUR_MS,
};

/** Marking sooner than this after the previous dose asks for confirmation. */
const CONFIRM_WITHIN_MS: Record<Schedule, number> = {
  twice_daily: 6 * HOUR_MS,
  once_daily: 12 * HOUR_MS,
};

export interface Dose extends DoseKey {
  id: number;
  medicationId: number;
  /** The medication's schedule when the record was made. */
  schedule: Schedule;
  baseDueAt: number;
  /** Differs from baseDueAt only when shifted. */
  dueAt: number;
  takenAt: number | null;
}

export type NewDose = DoseKey & { schedule: Schedule; baseDueAt: number };
export type Timing = { schedule: Schedule; dose1Minute: number };

export type DoseStatus = 'taken' | 'upcoming' | 'pending' | 'not-logged';
export type StatusDose = Dose & {
  status: DoseStatus;
  /** When an unmarked dose stops being markable: the next one is due. */
  closesAt: number;
};

export const STATUS_LABELS: Record<DoseStatus, string> = {
  taken: 'Taken',
  upcoming: 'Upcoming',
  pending: 'Pending',
  'not-logged': 'Not logged',
};

export const SCHEDULE_LABELS: Record<Schedule, string> = {
  twice_daily: 'Every 12 hours',
  once_daily: 'Once a day',
};

export function slotsOf(schedule: Schedule): readonly Slot[] {
  return schedule === 'once_daily' ? [1] : [1, 2];
}

/** Minutes after midnight of a slot's usual time. */
export function doseMinute(dose1Minute: number, slot: Slot): number {
  return dose1Minute + (slot - 1) * SLOT_GAP_MINUTES;
}

export function usualDueAt({ date, slot }: DoseKey, dose1Minute: number): number {
  return momentOf(date, doseMinute(dose1Minute, slot));
}

export function nextKey({ date, slot }: DoseKey, schedule: Schedule): DoseKey {
  if (schedule === 'twice_daily' && slot === 1) return { date, slot: 2 };
  return { date: addDays(date, 1), slot: 1 };
}

function newDoses({ schedule, dose1Minute }: Timing, from: string, to: string): NewDose[] {
  const doses: NewDose[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const slot of slotsOf(schedule)) {
      doses.push({ date, slot, schedule, baseDueAt: usualDueAt({ date, slot }, dose1Minute) });
    }
  }
  return doses;
}

/**
 * Records to create, up to tomorrow. Records are always made without gaps, so only the latest
 * recorded date onwards needs looking at. Nothing is made for a time before the medication was added.
 */
export function missingDoses(
  medication: Timing & { createdAt: number },
  latestDate: string | null,
  today: string,
): NewDose[] {
  const from = latestDate ?? toLocalDate(new Date(medication.createdAt));
  return newDoses(medication, from, addDays(today, 1)).filter(
    (dose) => dose.baseDueAt >= medication.createdAt,
  );
}

/**
 * What switching the schedule type creates: the new doses still ahead, through tomorrow, in places
 * not already used by a record that is kept (taken, or due by now).
 */
export function dosesAfterSwitch(existing: Dose[], timing: Timing, now: number): NewDose[] {
  const kept = new Set(
    existing
      .filter((dose) => dose.takenAt !== null || dose.dueAt <= now)
      .map((dose) => `${dose.date} ${dose.slot}`),
  );
  const today = toLocalDate(new Date(now));
  return newDoses(timing, today, addDays(today, 1)).filter(
    (dose) => dose.baseDueAt > now && !kept.has(`${dose.date} ${dose.slot}`),
  );
}

/**
 * New times for a future untaken dose after the usual time or the time zone changed, or null if
 * nothing changes. A shifted dose keeps its moment unless `dropShift` (the user edited the time).
 */
export function retimed(
  dose: Dose,
  dose1Minute: number,
  now: number,
  dropShift: boolean,
): { baseDueAt: number; dueAt: number } | null {
  if (dose.takenAt !== null || dose.dueAt <= now) return null;
  const baseDueAt = usualDueAt(dose, dose1Minute);
  const dueAt = dropShift || dose.dueAt === dose.baseDueAt ? baseDueAt : dose.dueAt;
  return baseDueAt === dose.baseDueAt && dueAt === dose.dueAt ? null : { baseDueAt, dueAt };
}

/** Auto-shift (twice daily only): the new time of the next dose, or null if it should not move. */
export function shiftedDueAt(autoShift: boolean, next: Dose | null, takenAt: number): number | null {
  if (!autoShift || !next || next.schedule !== 'twice_daily') return null;
  if (next.takenAt !== null || takenAt >= next.baseDueAt) return null;
  return takenAt + INTERVAL_MS.twice_daily;
}

/** Adds each dose's status. Pass a medication's doses together, including the day after. */
export function withStatus(doses: Dose[], now: number): StatusDose[] {
  const byKey = new Map(
    doses.map((dose) => [`${dose.medicationId} ${dose.date} ${dose.slot}`, dose]),
  );
  return doses.map((dose) => {
    const key = nextKey(dose, dose.schedule);
    const next = byKey.get(`${dose.medicationId} ${key.date} ${key.slot}`);
    // Without a next record of the same kind (archived, or the schedule was switched), the dose
    // closes when the next one would have been due.
    const closesAt =
      next?.schedule === dose.schedule
        ? next.dueAt
        : dose.baseDueAt + INTERVAL_MS[dose.schedule];
    let status: DoseStatus = 'pending';
    if (dose.takenAt !== null) status = 'taken';
    else if (now >= closesAt) status = 'not-logged';
    else if (now < dose.dueAt) status = 'upcoming';
    return { ...dose, status, closesAt };
  });
}

export const isOpen = (dose: StatusDose) =>
  dose.status === 'pending' || dose.status === 'upcoming';

/** The earliest untaken dose still open; it drives the countdown and button. */
export function activeDose(doses: StatusDose[]): StatusDose | null {
  let active: StatusDose | null = null;
  for (const dose of doses) {
    if (isOpen(dose) && (active === null || dose.dueAt < active.dueAt)) active = dose;
  }
  return active;
}

/** The Today card shows the priority medication, otherwise the one due soonest. */
export function cardMedication<T extends { id: number; isPriority: boolean; doses: StatusDose[] }>(
  medications: T[],
): T | null {
  const priority = medications.find((medication) => medication.isPriority);
  if (priority) return priority;
  const dueAt = (medication: T) => activeDose(medication.doses)?.dueAt ?? Infinity;
  return [...medications].sort((a, b) => dueAt(a) - dueAt(b) || a.id - b.id)[0] ?? null;
}

/**
 * The doses Today and Meds show: today's, plus yesterday's while it can still be marked, or after
 * it was marked past midnight (so it can be undone) until the next one is due.
 */
export function dosesForToday(doses: StatusDose[], now: number): StatusDose[] {
  const today = toLocalDate(new Date(now));
  const yesterday = addDays(today, -1);
  return doses
    .filter((dose) => {
      if (dose.date === today) return true;
      if (dose.date !== yesterday) return false;
      if (isOpen(dose)) return true;
      return (
        dose.takenAt !== null &&
        toLocalDate(new Date(dose.takenAt)) === today &&
        now < dose.closesAt
      );
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot);
}

/**
 * The moments a time of day entered for a dose can mean: none if it is in the future or does not
 * fit, and two (ask which) only for a once-daily dose, which stays open across two days.
 */
export function lateEntryMoments(dose: Dose, minute: number, now: number): number[] {
  const on = (days: number) => momentOf(addDays(dose.date, days), minute);
  if (dose.schedule === 'once_daily') {
    const earliest = Math.min(momentOf(dose.date, 0), dose.dueAt - 12 * HOUR_MS);
    const latest = Math.min(now, dose.baseDueAt + INTERVAL_MS.once_daily);
    return [on(-1), on(0), on(1)].filter((moment) => moment >= earliest && moment <= latest);
  }
  // Twice daily: on the dose's date, except that a time long before the dose means after
  // midnight, and one long after means the evening before.
  let moment = on(0);
  if (moment < dose.baseDueAt - 12 * HOUR_MS) moment = on(1);
  else if (moment > dose.baseDueAt + 18 * HOUR_MS) moment = on(-1);
  return moment <= now ? [moment] : [];
}

/** When the dose before this intake was taken, if recent enough to ask for confirmation. */
export function recentIntake(doses: Dose[], dose: Dose, takenAt: number): number | null {
  let latest: number | null = null;
  for (const other of doses) {
    if (other.medicationId !== dose.medicationId || other.id === dose.id) continue;
    if (other.takenAt === null || other.takenAt > takenAt) continue;
    if (latest === null || other.takenAt > latest) latest = other.takenAt;
  }
  return latest !== null && takenAt - latest < CONFIRM_WITHIN_MS[dose.schedule] ? latest : null;
}

/** "AM", "Last night's PM", "Daily", "Yesterday's dose" and so on. */
export function doseName({ date, slot, schedule }: Dose, today: string): string {
  if (schedule === 'once_daily') {
    if (date === addDays(today, -1)) return "Yesterday's dose";
    return date === addDays(today, 1) ? "Tomorrow's dose" : 'Daily';
  }
  const name = slot === 1 ? 'AM' : 'PM';
  if (date === addDays(today, -1) && slot === 2) return "Last night's PM";
  return date === addDays(today, 1) ? `Tomorrow's ${name}` : name;
}

export function markLabel(dose: Dose, today: string): string {
  if (dose.schedule === 'twice_daily') return `Mark ${doseName(dose, today)} Dose Taken`;
  if (dose.date === addDays(today, -1)) return "Mark Yesterday's Dose Taken";
  return dose.date === addDays(today, 1) ? "Mark Tomorrow's Dose Taken" : 'Mark Dose Taken';
}

/** The countdown line, and how much of the interval before the dose has passed (0 to 1). */
export function countdown(dose: Dose, now: number): { text: string; progress: number } {
  const remaining = dose.dueAt - now;
  const progress = Math.min(1, Math.max(0, 1 - remaining / INTERVAL_MS[dose.schedule]));
  if (remaining <= 0) {
    const name = doseName(dose, toLocalDate(new Date(now)));
    let subject = `${name} dose`;
    if (dose.schedule === 'once_daily') subject = name === 'Daily' ? 'Dose' : name;
    return { text: `${subject} due • ${formatTime(dose.dueAt)}`, progress };
  }
  const minutes = Math.ceil(remaining / 60_000);
  const pad = (value: number) => String(value).padStart(2, '0');
  const left = `${pad(Math.floor(minutes / 60))}h ${pad(minutes % 60)}m`;
  return { text: `Next Dose in ${left} • ${formatTime(dose.dueAt)}`, progress };
}

/** "AM Taken • PM Pending" or "Daily Taken", for one medication on one date. */
export function dayStatusText(doses: StatusDose[]): string {
  return [...doses]
    .sort((a, b) => a.slot - b.slot)
    .map((dose) => {
      const name = dose.schedule === 'once_daily' ? 'Daily' : dose.slot === 1 ? 'AM' : 'PM';
      return `${name} ${STATUS_LABELS[dose.status]}`;
    })
    .join(' • ');
}

/** "Every 12 hrs • 8:00 AM & 8:00 PM" or "Daily • 8:00 PM". */
export function scheduleSummary({ schedule, dose1Minute }: Timing): string {
  if (schedule === 'once_daily') return `Daily • ${formatClock(dose1Minute)}`;
  return `Every 12 hrs • ${formatClock(dose1Minute)} & ${formatClock(dose1Minute + SLOT_GAP_MINUTES)}`;
}
