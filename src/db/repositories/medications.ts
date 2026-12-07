import type { Schedule } from '../../domain/doses';
import { handleOf, type Database } from '../connection';
import { fillDoses, retimeOpenDoses, switchDoses } from './dose-events';

export type MedicationCategory = 'hormonal' | 'metformin' | 'supplement' | 'other';

export interface MedicationInput {
  name: string;
  category?: MedicationCategory;
  doseText?: string | null;
  /** Defaults to twice_daily. */
  schedule?: Schedule;
  /**
   * Minutes after midnight. Twice daily: 0-719, and Dose 2 is 720 later and is not stored.
   * Once daily: 0-1439.
   */
  dose1Minute: number;
  autoShift?: boolean;
  remindersEnabled?: boolean;
}

export interface Medication {
  id: number;
  name: string;
  category: MedicationCategory;
  doseText: string | null;
  schedule: Schedule;
  dose1Minute: number;
  autoShift: boolean;
  remindersEnabled: boolean;
  isPriority: boolean;
  archivedAt: number | null;
}

type MedicationRow = Omit<Medication, 'autoShift' | 'remindersEnabled' | 'isPriority'> & {
  autoShift: number;
  remindersEnabled: number;
  isPriority: number;
};

const SELECT = `SELECT id, name, category, dose_text AS doseText, schedule,
  dose1_minute AS dose1Minute,
  auto_shift AS autoShift, reminders_enabled AS remindersEnabled, is_priority AS isPriority,
  archived_at AS archivedAt FROM medications`;

function toMedication(row: MedicationRow): Medication {
  return {
    ...row,
    autoShift: row.autoShift === 1,
    remindersEnabled: row.remindersEnabled === 1,
    isPriority: row.isPriority === 1,
  };
}

function values(input: MedicationInput) {
  return [
    input.name.trim(),
    input.category ?? 'other',
    input.doseText?.trim() || null,
    input.schedule ?? 'twice_daily',
    input.dose1Minute,
    (input.autoShift ?? true) ? 1 : 0,
    (input.remindersEnabled ?? true) ? 1 : 0,
  ];
}

export async function getMedication(db: Database, id: number): Promise<Medication | null> {
  const row = await handleOf(db).getFirst<MedicationRow>(`${SELECT} WHERE id = ?`, [id]);
  return row && toMedication(row);
}

export async function listActiveMedications(db: Database): Promise<Medication[]> {
  const rows = await handleOf(db).getAll<MedicationRow>(
    `${SELECT} WHERE archived_at IS NULL ORDER BY is_priority DESC, id`,
  );
  return rows.map(toMedication);
}

/** Includes archived ones, for the history of past dates. */
export async function listAllMedications(db: Database): Promise<Medication[]> {
  const rows = await handleOf(db).getAll<MedicationRow>(`${SELECT} ORDER BY is_priority DESC, id`);
  return rows.map(toMedication);
}

export async function createMedication(
  db: Database,
  input: MedicationInput,
  now: number,
): Promise<number> {
  const result = await handleOf(db).run(
    `INSERT INTO medications
       (name, category, dose_text, schedule, dose1_minute, auto_shift, reminders_enabled,
        created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [...values(input), now, now],
  );
  return result.lastInsertRowId;
}

/**
 * Replaces the editable fields of an active medication. A new time moves its future untaken doses,
 * and a new schedule type replaces them, in the same transaction.
 */
export async function updateMedication(
  db: Database,
  id: number,
  input: MedicationInput,
  now: number,
): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    const before = await tx.getFirst<{ schedule: Schedule; dose1Minute: number }>(
      `SELECT schedule, dose1_minute AS dose1Minute FROM medications
       WHERE id = ? AND archived_at IS NULL`,
      [id],
    );
    if (!before) throw new Error(`No active medication ${id}`);
    const schedule = input.schedule ?? 'twice_daily';
    const switched = before.schedule !== schedule;
    const moved = before.dose1Minute !== input.dose1Minute;
    // Complete the history under the old times before changing them.
    if (switched || moved) await fillDoses(tx, id, now);
    await tx.run(
      `UPDATE medications SET name = ?, category = ?, dose_text = ?, schedule = ?, dose1_minute = ?,
         auto_shift = ?, reminders_enabled = ?, updated_at = ? WHERE id = ?`,
      [...values(input), now, id],
    );
    if (switched) await switchDoses(tx, id, { schedule, dose1Minute: input.dose1Minute }, now);
    else if (moved) await retimeOpenDoses(tx, id, input.dose1Minute, now, true);
  });
}

/** Keeps the row and its history, and removes future untaken doses, or changes nothing. */
export async function archiveMedication(db: Database, id: number, now: number): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    await fillDoses(tx, id, now);
    const result = await tx.run(
      `UPDATE medications SET archived_at = ?, is_priority = 0, updated_at = ?
       WHERE id = ? AND archived_at IS NULL`,
      [now, now, id],
    );
    if (result.changes !== 1) throw new Error(`No active medication ${id}`);
    await tx.run(
      'DELETE FROM dose_events WHERE medication_id = ? AND taken_at IS NULL AND due_at > ?',
      [id, now],
    );
  });
}

/** Clears the old priority and sets the new one, or changes nothing. Pass null for none. */
export async function setPriorityMedication(
  db: Database,
  id: number | null,
  now: number,
): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    await tx.run('UPDATE medications SET is_priority = 0, updated_at = ? WHERE is_priority = ?', [now, 1]);
    if (id === null) return;
    const result = await tx.run(
      'UPDATE medications SET is_priority = 1, updated_at = ? WHERE id = ? AND archived_at IS NULL',
      [now, id],
    );
    // Throwing rolls back the clearing above.
    if (result.changes !== 1) throw new Error(`No active medication ${id}`);
  });
}
