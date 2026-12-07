import { assertLocalDate } from '../../domain/dates';
import { handleOf, type Database, type Executor } from '../connection';

export interface DailyLog {
  date: string;
  /** null means not logged, which differs from 0 (None). */
  flow: number | null;
  padsUsed: number;
  clots: number | null;
  pain: number | null;
  cycleStartOverride: 0 | 1 | null;
  symptomIds: number[];
}

/** Omitted fields keep their value; null clears one. */
export type DailyLogChanges = Partial<Omit<DailyLog, 'date'>>;

export interface Symptom {
  id: number;
  code: string;
  label: string;
}

type LogRow = Omit<DailyLog, 'symptomIds'>;

const SELECT_LOG = `SELECT log_date AS date, flow, pads_used AS padsUsed, clots, pain,
  cycle_start_override AS cycleStartOverride FROM daily_logs`;

export function listSymptoms(db: Database): Promise<Symptom[]> {
  return handleOf(db).getAll<Symptom>('SELECT id, code, label FROM symptoms ORDER BY sort_order');
}

async function readLog(tx: Executor, date: string): Promise<DailyLog | null> {
  const row = await tx.getFirst<LogRow>(`${SELECT_LOG} WHERE log_date = ?`, [date]);
  if (!row) return null;
  const symptoms = await tx.getAll<{ id: number }>(
    'SELECT symptom_id AS id FROM daily_log_symptoms WHERE log_date = ? ORDER BY symptom_id',
    [date],
  );
  return { ...row, symptomIds: symptoms.map((symptom) => symptom.id) };
}

export async function getDailyLog(db: Database, date: string): Promise<DailyLog | null> {
  assertLocalDate(date);
  return handleOf(db).transaction((tx) => readLog(tx, date));
}

export async function listDailyLogs(db: Database, from: string, to: string): Promise<DailyLog[]> {
  assertLocalDate(from);
  assertLocalDate(to);
  return handleOf(db).transaction(async (tx) => {
    const rows = await tx.getAll<LogRow>(
      `${SELECT_LOG} WHERE log_date BETWEEN ? AND ? ORDER BY log_date`,
      [from, to],
    );
    const links = await tx.getAll<{ date: string; id: number }>(
      `SELECT log_date AS date, symptom_id AS id FROM daily_log_symptoms
       WHERE log_date BETWEEN ? AND ? ORDER BY log_date, symptom_id`,
      [from, to],
    );
    return rows.map((row) => ({
      ...row,
      symptomIds: links.filter((link) => link.date === row.date).map((link) => link.id),
    }));
  });
}

function isEmpty(log: DailyLog): boolean {
  return (
    log.flow === null &&
    log.padsUsed === 0 &&
    log.clots === null &&
    log.pain === null &&
    log.cycleStartOverride === null &&
    log.symptomIds.length === 0
  );
}

/** Saves the changed fields of one day. A day with nothing logged has no row. */
export async function saveDailyLog(
  db: Database,
  date: string,
  changes: DailyLogChanges,
  now: number,
): Promise<void> {
  assertLocalDate(date);
  await handleOf(db).transaction(async (tx) => {
    const current: DailyLog = (await readLog(tx, date)) ?? {
      date,
      flow: null,
      padsUsed: 0,
      clots: null,
      pain: null,
      cycleStartOverride: null,
      symptomIds: [],
    };
    const keep = <T>(change: T | undefined, value: T): T => (change === undefined ? value : change);
    const next: DailyLog = {
      date,
      flow: keep(changes.flow, current.flow),
      padsUsed: keep(changes.padsUsed, current.padsUsed),
      clots: keep(changes.clots, current.clots),
      pain: keep(changes.pain, current.pain),
      cycleStartOverride: keep(changes.cycleStartOverride, current.cycleStartOverride),
      symptomIds: [...new Set(keep(changes.symptomIds, current.symptomIds))],
    };

    // Without flow there is nothing to override, so an earlier mark is dropped rather than
    // applying again later. Asking for "new period" without flow still fails.
    if (changes.cycleStartOverride === undefined && (next.flow === null || next.flow < 1)) {
      next.cycleStartOverride = null;
    }

    if (isEmpty(next)) {
      await tx.run('DELETE FROM daily_logs WHERE log_date = ?', [date]);
      return;
    }

    // Never INSERT OR REPLACE: replacing the row would cascade-delete its symptoms.
    await tx.run(
      `INSERT INTO daily_logs
         (log_date, flow, pads_used, clots, pain, cycle_start_override, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (log_date) DO UPDATE SET
         flow = excluded.flow,
         pads_used = excluded.pads_used,
         clots = excluded.clots,
         pain = excluded.pain,
         cycle_start_override = excluded.cycle_start_override,
         updated_at = excluded.updated_at`,
      [date, next.flow, next.padsUsed, next.clots, next.pain, next.cycleStartOverride, now, now],
    );

    if (changes.symptomIds !== undefined) {
      await tx.run('DELETE FROM daily_log_symptoms WHERE log_date = ?', [date]);
      for (const id of next.symptomIds) {
        await tx.run('INSERT INTO daily_log_symptoms (log_date, symptom_id) VALUES (?, ?)', [date, id]);
      }
    }
  });
}
