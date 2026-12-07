// Where medications and doses are kept. The web variant (meds-store.web.ts) only holds them in memory.
import { useMemo } from 'react';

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
      add: (input) => createMedication(db, input, Date.now()),
      save: (id, input) => updateMedication(db, id, input, Date.now()),
      setPriority: (id) => setPriorityMedication(db, id, Date.now()),
      archive: (id) => archiveMedication(db, id, Date.now()),
      mark: async (doseId, takenAt) => {
        await markDoseTaken(db, doseId, takenAt, Date.now());
      },
      undo: (doseId) => unmarkDoseTaken(db, doseId, Date.now()),
    }),
    [db],
  );
}
