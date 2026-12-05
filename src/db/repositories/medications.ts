import { handleOf, type Database } from '../connection';

export type MedicationCategory = 'hormonal' | 'metformin' | 'supplement' | 'other';

export interface MedicationInput {
  name: string;
  category?: MedicationCategory;
  doseText?: string | null;
  /** Minutes after midnight, 0-719. Dose 2 is 720 later and is not stored. */
  dose1Minute: number;
  autoShift?: boolean;
  remindersEnabled?: boolean;
}

export interface Medication {
  id: number;
  name: string;
  category: MedicationCategory;
  doseText: string | null;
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

const SELECT = `SELECT id, name, category, dose_text AS doseText, dose1_minute AS dose1Minute,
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

export async function createMedication(
  db: Database,
  input: MedicationInput,
  now: number,
): Promise<number> {
  const result = await handleOf(db).run(
    `INSERT INTO medications
       (name, category, dose_text, dose1_minute, auto_shift, reminders_enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [...values(input), now, now],
  );
  return result.lastInsertRowId;
}

/** Replaces the editable fields of an active medication. */
export async function updateMedication(
  db: Database,
  id: number,
  input: MedicationInput,
  now: number,
): Promise<void> {
  const result = await handleOf(db).run(
    `UPDATE medications SET name = ?, category = ?, dose_text = ?, dose1_minute = ?,
       auto_shift = ?, reminders_enabled = ?, updated_at = ?
     WHERE id = ? AND archived_at IS NULL`,
    [...values(input), now, id],
  );
  if (result.changes !== 1) throw new Error(`No active medication ${id}`);
}

/** Keeps the row and its history. Removing future doses belongs to Milestone 5. */
export async function archiveMedication(db: Database, id: number, now: number): Promise<void> {
  const result = await handleOf(db).run(
    `UPDATE medications SET archived_at = ?, is_priority = 0, updated_at = ?
     WHERE id = ? AND archived_at IS NULL`,
    [now, now, id],
  );
  if (result.changes !== 1) throw new Error(`No active medication ${id}`);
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
