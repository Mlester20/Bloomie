// Brings the phone's scheduled reminders in line with the database.
import { listDoseEvents, syncDoseEvents } from '@/db/repositories/dose-events';
import { listAllMedications } from '@/db/repositories/medications';
import type { Database } from '@/db/open';
import { addDays, toLocalDate } from '@/domain/dates';
import { HORIZON_DAYS, planReminders } from '@/domain/reminders';

import { clearReminders, replaceReminders } from './notifications';

async function reconcile(db: Database): Promise<void> {
  const now = Date.now();
  await syncDoseEvents(db, now);
  const today = toLocalDate(new Date(now));
  const [medications, doses] = await Promise.all([
    listAllMedications(db),
    listDoseEvents(db, addDays(today, -1), addDays(today, HORIZON_DAYS + 1)),
  ]);
  await replaceReminders(planReminders(medications, doses, now));
}

let queue: Promise<void> = Promise.resolve();

// One after another, so an older plan can never overwrite a newer one. A failure is only logged:
// tracking must keep working, and the next run puts the reminders right.
function enqueue(work: () => Promise<void>): Promise<void> {
  queue = queue
    .then(work)
    .catch((error: unknown) => console.warn('Could not update reminders', error));
  return queue;
}

export function reconcileReminders(db: Database): Promise<void> {
  return enqueue(() => reconcile(db));
}

export function clearAllReminders(): Promise<void> {
  return enqueue(clearReminders);
}
