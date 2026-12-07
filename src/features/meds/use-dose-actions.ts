// Marking and undoing, with their confirmations. Shared by Today and Meds.
import { useRef } from 'react';

import { ask, tell } from '@/components/ask';
import { addDays, formatClock, formatDayMonth, formatTime, toLocalDate } from '@/domain/dates';
import { lateEntryMoments, recentIntake, type StatusDose } from '@/domain/doses';

import { useMedsStore } from './meds-store';
import type { MedicationWithDoses } from './use-meds';

function dayWord(moment: number): string {
  const date = toLocalDate(new Date(moment));
  const today = toLocalDate(new Date());
  if (date === today) return 'Today';
  return date === addDays(today, -1) ? 'Yesterday' : formatDayMonth(date);
}

export function useDoseActions(refresh: () => Promise<void>) {
  const store = useMedsStore();
  const busy = useRef(false);

  /** Saves once at a time, and offers Retry if it fails. */
  async function run(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } catch (error) {
      console.warn('Could not save the dose', error);
      ask('Not saved', 'Your change could not be saved.', [
        { label: 'Retry', onPress: () => run(work) },
      ]);
    } finally {
      busy.current = false;
    }
    await refresh();
  }

  function mark(medication: MedicationWithDoses, dose: StatusDose, takenAt = Date.now()) {
    const save = () => run(() => store.mark(dose.id, takenAt));
    const previous = recentIntake(medication.doses, dose, takenAt);
    if (previous === null) {
      save();
      return;
    }
    const day = dayWord(previous);
    ask(
      'Mark as taken?',
      `The previous dose of ${medication.name} was marked as taken ${
        day === 'Today' ? '' : `${day.toLowerCase()} `
      }at ${formatTime(previous)}.`,
      [{ label: 'Mark taken', onPress: save }],
    );
  }

  /** The user gives the time the dose was really taken, as minutes after midnight. */
  function markAt(medication: MedicationWithDoses, dose: StatusDose, minute: number) {
    const moments = lateEntryMoments(dose, minute, Date.now());
    if (moments.length === 0) {
      tell('Time not used', 'That time is in the future, or does not fit this dose.');
    } else if (moments.length === 1) {
      mark(medication, dose, moments[0]);
    } else {
      ask(
        'Which day?',
        `You entered ${formatClock(minute)}.`,
        moments.map((moment) => ({
          label: dayWord(moment),
          onPress: () => mark(medication, dose, moment),
        })),
      );
    }
  }

  function undo(dose: StatusDose) {
    if (dose.takenAt === null) return;
    ask('Undo "Taken"?', `It was marked as taken at ${formatTime(dose.takenAt)}.`, [
      { label: 'Undo', onPress: () => run(() => store.undo(dose.id)) },
    ]);
  }

  return { mark, markAt, undo, run };
}
