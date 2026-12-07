// Storage of dose records. Which doses exist and when they are due is decided in domain/doses.
import { assertLocalDate, toLocalDate } from '../../domain/dates';
import {
  dosesAfterSwitch,
  missingDoses,
  nextKey,
  retimed,
  shiftedDueAt,
  usualDueAt,
  type Dose,
  type DoseKey,
  type Schedule,
  type Slot,
  type Timing,
} from '../../domain/doses';
import { handleOf, type Database, type Executor } from '../connection';

export type DoseSlot = Slot;
export type DoseEvent = Dose;
export type NewDoseEvent = Pick<DoseEvent, 'medicationId' | 'date' | 'slot' | 'baseDueAt'> & {
  schedule?: Schedule;
};

const SELECT = `SELECT id, medication_id AS medicationId, dose_date AS date, slot, schedule,
  base_due_at AS baseDueAt, due_at AS dueAt, taken_at AS takenAt FROM dose_events`;

async function insertMissing(tx: Executor, dose: NewDoseEvent, now: number): Promise<void> {
  await tx.run(
    `INSERT INTO dose_events
       (medication_id, dose_date, slot, schedule, base_due_at, due_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (medication_id, dose_date, slot) DO NOTHING`,
    [
      dose.medicationId,
      dose.date,
      dose.slot,
      dose.schedule ?? 'twice_daily',
      dose.baseDueAt,
      dose.baseDueAt,
      now,
      now,
    ],
  );
}

function findByKey(tx: Executor, medicationId: number, key: DoseKey) {
  return tx.getFirst<DoseEvent>(
    `${SELECT} WHERE medication_id = ? AND dose_date = ? AND slot = ?`,
    [medicationId, key.date, key.slot],
  );
}

/** Creates the record for a slot, or returns the one that already exists. */
export async function ensureDoseEvent(
  db: Database,
  dose: NewDoseEvent,
  now: number,
): Promise<DoseEvent> {
  assertLocalDate(dose.date);
  return handleOf(db).transaction(async (tx) => {
    await insertMissing(tx, dose, now);
    const row = await findByKey(tx, dose.medicationId, dose);
    if (!row) throw new Error('Dose event was not created');
    return row;
  });
}

export async function listDoseEventsByDate(db: Database, date: string): Promise<DoseEvent[]> {
  assertLocalDate(date);
  return handleOf(db).getAll<DoseEvent>(`${SELECT} WHERE dose_date = ? ORDER BY due_at, id`, [date]);
}

/** Every medication's records from one date to another, both included. */
export async function listDoseEvents(db: Database, from: string, to: string): Promise<DoseEvent[]> {
  assertLocalDate(from);
  assertLocalDate(to);
  return handleOf(db).getAll<DoseEvent>(
    `${SELECT} WHERE dose_date BETWEEN ? AND ? ORDER BY medication_id, dose_date, slot`,
    [from, to],
  );
}

/** Moves a medication's future untaken doses to its usual time. Only inside a transaction. */
export async function retimeOpenDoses(
  tx: Executor,
  medicationId: number,
  dose1Minute: number,
  now: number,
  dropShift: boolean,
): Promise<void> {
  const open = await tx.getAll<DoseEvent>(
    `${SELECT} WHERE medication_id = ? AND taken_at IS NULL AND due_at > ?`,
    [medicationId, now],
  );
  for (const dose of open) {
    const times = retimed(dose, dose1Minute, now, dropShift);
    if (!times) continue;
    await tx.run('UPDATE dose_events SET base_due_at = ?, due_at = ?, updated_at = ? WHERE id = ?', [
      times.baseDueAt,
      times.dueAt,
      now,
      dose.id,
    ]);
  }
}

type ActiveMedication = Timing & { id: number; createdAt: number };

const ACTIVE = `SELECT id, schedule, dose1_minute AS dose1Minute, created_at AS createdAt
  FROM medications WHERE archived_at IS NULL`;

async function fill(tx: Executor, medication: ActiveMedication, now: number): Promise<void> {
  await retimeOpenDoses(tx, medication.id, medication.dose1Minute, now, false);
  const latest = await tx.getFirst<{ date: string | null }>(
    'SELECT MAX(dose_date) AS date FROM dose_events WHERE medication_id = ?',
    [medication.id],
  );
  const today = toLocalDate(new Date(now));
  for (const dose of missingDoses(medication, latest?.date ?? null, today)) {
    await insertMissing(tx, { ...dose, medicationId: medication.id }, now);
  }
}

/** Fills in one active medication's records. Only inside a transaction. */
export async function fillDoses(tx: Executor, medicationId: number, now: number): Promise<void> {
  const medication = await tx.getFirst<ActiveMedication>(`${ACTIVE} AND id = ?`, [medicationId]);
  if (medication) await fill(tx, medication, now);
}

/**
 * Brings the records up to date: future doses follow the current time zone, and missing ones are
 * created up to tomorrow. Safe to run again and again.
 */
export async function syncDoseEvents(db: Database, now: number): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    for (const medication of await tx.getAll<ActiveMedication>(ACTIVE)) {
      await fill(tx, medication, now);
    }
  });
}

/**
 * Replaces a medication's future untaken doses after its schedule type changed. Taken doses and
 * ones already due are kept. Only inside a transaction.
 */
export async function switchDoses(
  tx: Executor,
  medicationId: number,
  timing: Timing,
  now: number,
): Promise<void> {
  await tx.run(
    'DELETE FROM dose_events WHERE medication_id = ? AND taken_at IS NULL AND due_at > ?',
    [medicationId, now],
  );
  const kept = await tx.getAll<DoseEvent>(
    `${SELECT} WHERE medication_id = ? AND dose_date >= ?`,
    [medicationId, toLocalDate(new Date(now))],
  );
  for (const dose of dosesAfterSwitch(kept, timing, now)) {
    await insertMissing(tx, { ...dose, medicationId }, now);
  }
}

/**
 * Marks a dose and applies auto-shift to the next one, or neither. Returns false if it was already
 * marked, so a double tap keeps the first time.
 */
export async function markDoseTaken(
  db: Database,
  id: number,
  takenAt: number,
  now: number,
): Promise<boolean> {
  return handleOf(db).transaction(async (tx) => {
    const result = await tx.run(
      'UPDATE dose_events SET taken_at = ?, updated_at = ? WHERE id = ? AND taken_at IS NULL',
      [takenAt, now, id],
    );
    if (result.changes !== 1) return false;

    const dose = await tx.getFirst<DoseEvent>(`${SELECT} WHERE id = ?`, [id]);
    if (!dose) throw new Error(`No dose ${id}`);
    const medication = await tx.getFirst<Timing & { autoShift: number }>(
      `SELECT schedule, dose1_minute AS dose1Minute, auto_shift AS autoShift
       FROM medications WHERE id = ? AND archived_at IS NULL`,
      [dose.medicationId],
    );
    // Only a twice-daily dose of a twice-daily medication has a next dose to move.
    if (medication?.schedule !== 'twice_daily' || dose.schedule !== 'twice_daily') return true;

    const key = nextKey(dose, dose.schedule);
    const baseDueAt = usualDueAt(key, medication.dose1Minute);
    if (baseDueAt > now) {
      await insertMissing(
        tx,
        { ...key, medicationId: dose.medicationId, schedule: dose.schedule, baseDueAt },
        now,
      );
    }
    const next = await findByKey(tx, dose.medicationId, key);
    const dueAt = shiftedDueAt(medication.autoShift === 1, next, takenAt);
    if (next && dueAt !== null) {
      await tx.run('UPDATE dose_events SET due_at = ?, updated_at = ? WHERE id = ?', [
        dueAt,
        now,
        next.id,
      ]);
    }
    return true;
  });
}

/** Undo: unmarks a dose and puts the next one back to its usual time, or neither. */
export async function unmarkDoseTaken(db: Database, id: number, now: number): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    const dose = await tx.getFirst<DoseEvent>(`${SELECT} WHERE id = ?`, [id]);
    if (!dose || dose.takenAt === null) return;
    await tx.run('UPDATE dose_events SET taken_at = NULL, updated_at = ? WHERE id = ?', [now, id]);
    if (dose.schedule !== 'twice_daily') return;
    const key = nextKey(dose, dose.schedule);
    await tx.run(
      `UPDATE dose_events SET due_at = base_due_at, updated_at = ?
       WHERE medication_id = ? AND dose_date = ? AND slot = ? AND schedule = 'twice_daily'`,
      [now, dose.medicationId, key.date, key.slot],
    );
  });
}
