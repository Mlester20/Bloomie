// Which reminders should be scheduled (Project.md 6.6). No React, database or notification code.
import { addDays, toLocalDate } from './dates';
import { slotsOf, usualDueAt, type Dose, type Schedule } from './doses';

export const HORIZON_DAYS = 14;
/** One more is kept for the prompt to reopen, so at most 60 are pending. */
export const MAX_DOSE_REMINDERS = 59;
const DAY_MS = 86_400_000;

export interface ReminderMedication {
  id: number;
  schedule: Schedule;
  dose1Minute: number;
  remindersEnabled: boolean;
  archivedAt: number | null;
}

export interface Reminder {
  /** Stable, so scheduling it again replaces it. */
  id: string;
  at: number;
  kind: 'dose' | 'reopen';
}

/**
 * When a medication's doses still to be taken are due. Records say what is taken or shifted; they
 * only reach tomorrow, so later doses are worked out from the usual times.
 */
function dueTimes(
  medication: ReminderMedication,
  doses: Dose[],
  now: number,
): number[] {
  const records = doses.filter((dose) => dose.medicationId === medication.id);
  const recorded = new Set(records.map((dose) => `${dose.date} ${dose.slot}`));
  const times = records.filter((dose) => dose.takenAt === null).map((dose) => dose.dueAt);

  // Before the latest recorded date, a slot without a record has no dose (see switching schedules).
  const latest = records.reduce((date, dose) => (dose.date > date ? dose.date : date), '');
  const today = toLocalDate(new Date(now));
  const last = addDays(today, HORIZON_DAYS);
  for (let date = latest > today ? latest : today; date <= last; date = addDays(date, 1)) {
    for (const slot of slotsOf(medication.schedule)) {
      if (!recorded.has(`${date} ${slot}`)) {
        times.push(usualDueAt({ date, slot }, medication.dose1Minute));
      }
    }
  }
  return times;
}

/**
 * The reminders that should be pending now: one for each minute in which doses are due, earliest
 * first, within 14 days, then a prompt to reopen Bloomi a day before they run out.
 */
export function planReminders(
  medications: ReminderMedication[],
  doses: Dose[],
  now: number,
): Reminder[] {
  const byMinute = new Map<number, number>();
  const until = now + HORIZON_DAYS * DAY_MS;
  for (const medication of medications) {
    if (!medication.remindersEnabled || medication.archivedAt !== null) continue;
    for (const at of dueTimes(medication, doses, now)) {
      if (at <= now || at > until) continue;
      const minute = Math.floor(at / 60_000);
      byMinute.set(minute, Math.min(at, byMinute.get(minute) ?? at));
    }
  }

  const reminders: Reminder[] = [...byMinute]
    .sort(([a], [b]) => a - b)
    .slice(0, MAX_DOSE_REMINDERS)
    .map(([minute, at]) => ({ id: `dose-${minute}`, at, kind: 'dose' }));

  const lastDose = reminders.at(-1);
  if (lastDose) {
    const dayBefore = lastDose.at - DAY_MS;
    reminders.push({ id: 'reopen', at: dayBefore > now ? dayBefore : lastDose.at, kind: 'reopen' });
  }
  return reminders;
}
