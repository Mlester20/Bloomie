// Storage only. Deciding which doses exist, and when they are due, belongs to Milestone 5.
import { assertLocalDate } from '../../domain/dates';
import { handleOf, type Database } from '../connection';

export type DoseSlot = 1 | 2;

export interface DoseEvent {
  id: number;
  medicationId: number;
  date: string;
  slot: DoseSlot;
  baseDueAt: number;
  dueAt: number;
  takenAt: number | null;
}

export type NewDoseEvent = Pick<DoseEvent, 'medicationId' | 'date' | 'slot' | 'baseDueAt'>;

const SELECT = `SELECT id, medication_id AS medicationId, dose_date AS date, slot,
  base_due_at AS baseDueAt, due_at AS dueAt, taken_at AS takenAt FROM dose_events`;

/** Creates the record for a slot, or returns the one that already exists. */
export async function ensureDoseEvent(
  db: Database,
  dose: NewDoseEvent,
  now: number,
): Promise<DoseEvent> {
  assertLocalDate(dose.date);
  return handleOf(db).transaction(async (tx) => {
    await tx.run(
      `INSERT INTO dose_events
         (medication_id, dose_date, slot, base_due_at, due_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (medication_id, dose_date, slot) DO NOTHING`,
      [dose.medicationId, dose.date, dose.slot, dose.baseDueAt, dose.baseDueAt, now, now],
    );
    const row = await tx.getFirst<DoseEvent>(
      `${SELECT} WHERE medication_id = ? AND dose_date = ? AND slot = ?`,
      [dose.medicationId, dose.date, dose.slot],
    );
    if (!row) throw new Error('Dose event was not created');
    return row;
  });
}

export async function listDoseEventsByDate(db: Database, date: string): Promise<DoseEvent[]> {
  assertLocalDate(date);
  return handleOf(db).getAll<DoseEvent>(`${SELECT} WHERE dose_date = ? ORDER BY due_at, id`, [date]);
}

/** Returns false if it was already marked, so a double tap keeps the first time. */
export async function markDoseTaken(
  db: Database,
  id: number,
  takenAt: number,
  now: number,
): Promise<boolean> {
  const result = await handleOf(db).run(
    'UPDATE dose_events SET taken_at = ?, updated_at = ? WHERE id = ? AND taken_at IS NULL',
    [takenAt, now, id],
  );
  return result.changes === 1;
}

export async function unmarkDoseTaken(db: Database, id: number, now: number): Promise<void> {
  await handleOf(db).run('UPDATE dose_events SET taken_at = NULL, updated_at = ? WHERE id = ?', [
    now,
    id,
  ]);
}
