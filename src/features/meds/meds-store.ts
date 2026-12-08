// Where medications and doses are kept. The web variant (meds-store.web.ts) only holds them in memory.
import { useMemo } from 'react';

import type { Database } from '@/db/open';
import { useDatabase } from '@/db/provider';
import {
  listDoseEvents,
  markDoseTaken,
  syncDoseEvents,
  unmarkDoseTaken,
} from '@/db/repositories/dose-events';
import {
  archiveMedication,
  createMedication,
  listAllMedications,
  setPriorityMedication,
  updateMedication,
  type Medication,
  type MedicationInput,
} from '@/db/repositories/medications';
import type { Dose } from '@/domain/doses';
import { askToNotify, dismissDelivered } from '@/services/notifications';
import { reconcileReminders } from '@/services/reconcile';

export interface MedsRecords {
  /** Includes archived ones, for the history of past dates. */
  medications: Medication[];
  doses: Dose[];
}

export interface MedsStore {
  /** Brings the dose records up to date, then returns those from `from` to `to`. */
  load(from: string, to: string, now: number): Promise<MedsRecords>;
  add(input: MedicationInput): Promise<number>;
  save(id: number, input: MedicationInput): Promise<void>;
  setPriority(id: number | null): Promise<void>;
  archive(id: number): Promise<void>;
  mark(doseId: number, takenAt: number): Promise<void>;
  undo(doseId: number): Promise<void>;
}

// Reminders follow every change. Not awaited: the screen must not wait for Android, and a failure
// there must not look like the change was lost.
function remind(db: Database, input?: MedicationInput) {
  const wantsReminders = input !== undefined && (input.remindersEnabled ?? true);
  const ready = wantsReminders ? askToNotify().catch(() => undefined) : Promise.resolve();
  ready.then(() => reconcileReminders(db));
}

export function useMedsStore(): MedsStore {
  const db = useDatabase();
  return useMemo(
    () => ({
      async load(from, to, now) {
        await syncDoseEvents(db, now);
        const [medications, doses] = await Promise.all([
          listAllMedications(db),
          listDoseEvents(db, from, to),
        ]);
        return { medications, doses };
      },
      add: async (input) => {
        const id = await createMedication(db, input, Date.now());
        remind(db, input);
        return id;
      },
      save: async (id, input) => {
        await updateMedication(db, id, input, Date.now());
        remind(db, input);
      },
      setPriority: (id) => setPriorityMedication(db, id, Date.now()),
      archive: async (id) => {
        await archiveMedication(db, id, Date.now());
        remind(db);
      },
      mark: async (doseId, takenAt) => {
        await markDoseTaken(db, doseId, takenAt, Date.now());
        dismissDelivered().catch(() => undefined);
        remind(db);
      },
      undo: async (doseId) => {
        await unmarkDoseTaken(db, doseId, Date.now());
        remind(db);
      },
    }),
    [db],
  );
}
