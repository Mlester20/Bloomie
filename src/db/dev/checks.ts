// Temporary Milestone 1 acceptance checks. Throwaway databases only, never the real one.
// Not a test suite: automated tests arrive in Milestone 8.
import { deleteDatabaseAsync } from 'expo-sqlite';

import { addDays, daysBetween, isValidLocalDate, toLocalDate } from '../../domain/dates';
import { handleOf, type Database, type SqlValue } from '../connection';
import { migrate, SCHEMA_VERSION } from '../migrations';
import { closeDatabase, openDatabase } from '../open';
import { listCycleStarts, listPeriodDays, listPeriods } from '../repositories/cycles';
import { getDailyLog, listSymptoms, saveDailyLog } from '../repositories/daily-logs';
import {
  ensureDoseEvent,
  listDoseEventsByDate,
  markDoseTaken,
  unmarkDoseTaken,
} from '../repositories/dose-events';
import {
  archiveMedication,
  createMedication,
  getMedication,
  listActiveMedications,
  setPriorityMedication,
} from '../repositories/medications';
import { getProfile, saveProfile } from '../repositories/profile';

const CHECK_DB = 'bloomi-check.db';
const PERSIST_DB = 'bloomi-check-persist.db';
const PERSIST_DATE = '2026-01-15';

export interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function expectEqual(actual: unknown, expected: unknown, label: string): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  expect(a === e, `${label}: expected ${e}, got ${a}`);
}

/** Passes only if the work fails for the stated reason. */
async function expectFailure(work: () => Promise<unknown>, reason: RegExp, label: string) {
  try {
    await work();
  } catch (error) {
    expect(reason.test(String(error)), `${label}: failed for another reason: ${String(error)}`);
    return;
  }
  throw new Error(`${label}: was accepted`);
}

const CHECK_FAILED = /CHECK constraint failed/i;
const FK_FAILED = /FOREIGN KEY constraint failed/i;
const UNIQUE_FAILED = /UNIQUE constraint failed/i;

const sql = (db: Database, statement: string, params: SqlValue[] = []) =>
  handleOf(db).run(statement, params);

async function value(db: Database, statement: string, params: SqlValue[] = []): Promise<unknown> {
  const row = await handleOf(db).getFirst<Record<string, unknown>>(statement, params);
  return row && Object.values(row)[0];
}

const insertLog = (db: Database, date: string, extra: Record<string, number | null> = {}) => {
  const columns = ['log_date', 'created_at', 'updated_at', ...Object.keys(extra)];
  return sql(
    db,
    `INSERT INTO daily_logs (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    [date, 1, 1, ...Object.values(extra)],
  );
};

async function removeDatabase(name: string): Promise<void> {
  expect(name === CHECK_DB || name === PERSIST_DB, `Refusing to delete ${name}`);
  // Deleting a database that does not exist throws, which is fine here.
  await deleteDatabaseAsync(name).catch(() => undefined);
}

type Check = [name: string, run: (db: Database) => Promise<void>];

const CHECKS: Check[] = [
  [
    'Opens with foreign keys on, WAL mode and the current version',
    async (db) => {
      expectEqual(await value(db, 'PRAGMA foreign_keys'), 1, 'foreign_keys');
      expectEqual(await value(db, 'PRAGMA journal_mode'), 'wal', 'journal_mode');
      expectEqual(await value(db, 'PRAGMA user_version'), SCHEMA_VERSION, 'user_version');
    },
  ],
  [
    'Opening again migrates nothing and keeps data',
    async (db) => {
      await saveDailyLog(db, '2026-01-01', { flow: 2 }, 1);
      await migrate(db);
      const second = await openDatabase(CHECK_DB);
      try {
        expectEqual(await value(second, 'PRAGMA foreign_keys'), 1, 'second connection foreign_keys');
        expectEqual((await getDailyLog(second, '2026-01-01'))?.flow, 2, 'flow after reopen');
        expectEqual((await listSymptoms(second)).length, 7, 'symptoms not seeded twice');
      } finally {
        await closeDatabase(second);
      }
    },
  ],
  [
    'Tables, views and indexes exist',
    async (db) => {
      const rows = await handleOf(db).getAll<{ name: string }>(
        `SELECT name FROM sqlite_schema WHERE type IN (?, ?, ?) AND name NOT LIKE ? ORDER BY name`,
        ['table', 'view', 'index', 'sqlite_%'],
      );
      expectEqual(
        rows.map((row) => row.name),
        [
          'cycle_starts',
          'daily_log_symptoms',
          'daily_log_symptoms_by_symptom',
          'daily_logs',
          'daily_logs_heavy_or_clot',
          'dose_events',
          'dose_events_by_date',
          'dose_events_by_medication_due',
          'dose_events_open_by_due',
          'medications',
          'medications_one_priority',
          'period_days',
          'periods',
          'profile',
          'symptoms',
        ],
        'schema objects',
      );
    },
  ],
  [
    'Seven symptoms are seeded in order',
    async (db) => {
      expectEqual(
        (await listSymptoms(db)).map((symptom) => symptom.label),
        ['Mood Swings', 'Bloating', 'Tiredness', 'Cramps', 'Acne', 'Cravings', 'Headache'],
        'labels',
      );
    },
  ],
  [
    'Date helpers use the local calendar',
    async () => {
      // Just after midnight: toISOString would give the previous day east of UTC.
      expectEqual(toLocalDate(new Date(2026, 0, 1, 0, 30)), '2026-01-01', 'just after midnight');
      expectEqual(toLocalDate(new Date(2026, 11, 31, 23, 30)), '2026-12-31', 'just before midnight');
      expectEqual(addDays('2028-02-28', 1), '2028-02-29', 'leap day');
      expectEqual(addDays('2026-12-31', 1), '2027-01-01', 'year end');
      expectEqual(daysBetween('2026-01-29', '2026-02-02'), 4, 'days between');
      for (const bad of ['2026-02-30', '2025-02-29', '2026-13-01', '2026-1-5', '']) {
        expect(!isValidLocalDate(bad), `helper accepted ${bad}`);
      }
    },
  ],
  [
    'Impossible dates are rejected by the database and repositories',
    async (db) => {
      for (const bad of ['2026-02-30', '2025-02-29', '2026-13-01', '2026-04-31', '2026-1-5']) {
        await expectFailure(() => insertLog(db, bad), CHECK_FAILED, `database ${bad}`);
        await expectFailure(() => saveDailyLog(db, bad, { pain: 1 }, 1), /real YYYY-MM-DD/, bad);
      }
      await insertLog(db, '2028-02-29');
    },
  ],
  [
    'Daily log ranges and the new-period rule are enforced',
    async (db) => {
      const bad: Record<string, number | null>[] = [
        { flow: 5 },
        { flow: -1 },
        { pads_used: 51 },
        { pads_used: -1 },
        { clots: 3 },
        { pain: 11 },
        { cycle_start_override: 2 },
        { cycle_start_override: 1 },
        { cycle_start_override: 1, flow: 0 },
      ];
      for (const extra of bad) {
        await expectFailure(
          () => insertLog(db, '2026-01-01', extra),
          CHECK_FAILED,
          JSON.stringify(extra),
        );
      }
      await insertLog(db, '2026-01-01', { cycle_start_override: 1, flow: 1, pads_used: 50 });
      await expectFailure(
        () => saveDailyLog(db, '2026-01-02', { cycleStartOverride: 1 }, 1),
        CHECK_FAILED,
        'repository override without flow',
      );
    },
  ],
  [
    'Medication limits and defaults',
    async (db) => {
      const insert = (minute: number) =>
        sql(
          db,
          'INSERT INTO medications (name, dose1_minute, created_at, updated_at) VALUES (?, ?, ?, ?)',
          ['Sample', minute, 1, 1],
        );
      await expectFailure(() => insert(720), CHECK_FAILED, 'dose1_minute 720');
      await expectFailure(() => insert(-1), CHECK_FAILED, 'dose1_minute -1');
      await insert(0);
      const { lastInsertRowId } = await insert(719);
      const row = await getMedication(db, lastInsertRowId);
      expectEqual(
        row && [row.autoShift, row.remindersEnabled, row.isPriority, row.category],
        [true, true, false, 'other'],
        'auto_shift, reminders, priority, category defaults',
      );
      await expectFailure(
        () => createMedication(db, { name: '   ', dose1Minute: 480 }, 1),
        CHECK_FAILED,
        'blank name',
      );
    },
  ],
  [
    'Profile is a single validated row',
    async (db) => {
      const profile = { nickname: '  Sam  ', ageYears: 30, ageRecordedOn: '2026-01-01' };
      await saveProfile(db, profile, 1);
      await saveProfile(db, { ...profile, ageYears: 31 }, 2);
      expectEqual((await getProfile(db))?.nickname, 'Sam', 'trimmed nickname');
      expectEqual((await getProfile(db))?.ageYears, 31, 'updated age');
      expectEqual(await value(db, 'SELECT created_at FROM profile'), 1, 'created_at kept');
      await expectFailure(() => saveProfile(db, { ...profile, ageYears: 7 }, 3), CHECK_FAILED, 'age 7');
      await expectFailure(() => saveProfile(db, { ...profile, nickname: ' ' }, 3), CHECK_FAILED, 'blank');
      await expectFailure(
        () => saveProfile(db, { ...profile, nickname: 'x'.repeat(31) }, 3),
        CHECK_FAILED,
        '31 characters',
      );
      await expectFailure(
        () =>
          sql(
            db,
            `INSERT INTO profile (id, nickname, age_years, age_recorded_on, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [2, 'Two', 30, '2026-01-01', 1, 1],
          ),
        CHECK_FAILED,
        'second row',
      );
    },
  ],
  [
    'Foreign keys: reject, restrict and cascade',
    async (db) => {
      await expectFailure(
        () => saveDailyLog(db, '2026-01-01', { symptomIds: [99] }, 1),
        FK_FAILED,
        'unknown symptom',
      );
      expectEqual(await getDailyLog(db, '2026-01-01'), null, 'failed save left nothing');
      await saveDailyLog(db, '2026-01-01', { symptomIds: [1, 4] }, 1);
      await expectFailure(
        () => sql(db, 'DELETE FROM symptoms WHERE id = ?', [1]),
        FK_FAILED,
        'delete a used symptom',
      );
      await sql(db, 'DELETE FROM daily_logs WHERE log_date = ?', ['2026-01-01']);
      expectEqual(await value(db, 'SELECT COUNT(*) FROM daily_log_symptoms'), 0, 'cascade');
      const id = await createMedication(db, { name: 'Sample', dose1Minute: 480 }, 1);
      await ensureDoseEvent(db, { medicationId: id, date: '2026-01-01', slot: 1, baseDueAt: 10 }, 1);
      await expectFailure(
        () => sql(db, 'DELETE FROM medications WHERE id = ?', [id]),
        FK_FAILED,
        'delete a medication with doses',
      );
    },
  ],
  [
    'Saving a day again keeps its symptoms',
    async (db) => {
      await saveDailyLog(db, '2026-01-01', { flow: 2, symptomIds: [2, 4, 4] }, 1);
      await saveDailyLog(db, '2026-01-01', { pain: 0 }, 2);
      await saveDailyLog(db, '2026-01-01', { flow: 3 }, 3);
      const log = await getDailyLog(db, '2026-01-01');
      expectEqual(
        log && [log.flow, log.pain, log.clots, log.symptomIds],
        [3, 0, null, [2, 4]],
        'flow, pain, clots, symptoms',
      );
      expectEqual(await value(db, 'SELECT created_at FROM daily_logs'), 1, 'created_at kept');
    },
  ],
  [
    'A day with nothing logged keeps no row',
    async (db) => {
      const count = () => value(db, 'SELECT COUNT(*) FROM daily_logs');
      await saveDailyLog(db, '2026-01-01', {}, 1);
      await saveDailyLog(db, '2026-01-01', { padsUsed: 0 }, 1);
      expectEqual(await count(), 0, 'nothing logged');
      await saveDailyLog(db, '2026-01-01', { flow: 0 }, 1);
      expectEqual(await count(), 1, 'flow None is logged');
      await saveDailyLog(db, '2026-01-01', { flow: null }, 1);
      expectEqual(await count(), 0, 'cleared again');
      await saveDailyLog(db, '2026-01-01', { flow: 1, cycleStartOverride: 1 }, 1);
      await saveDailyLog(db, '2026-01-01', { flow: 0 }, 1);
      expectEqual(
        (await getDailyLog(db, '2026-01-01'))?.cycleStartOverride,
        null,
        'lower flow clears override',
      );
    },
  ],
  [
    'Priority moves in one transaction and rolls back on failure',
    async (db) => {
      const first = await createMedication(db, { name: 'First', dose1Minute: 480 }, 1);
      const second = await createMedication(db, { name: 'Second', dose1Minute: 540 }, 1);
      const archived = await createMedication(db, { name: 'Old', dose1Minute: 600 }, 1);
      await archiveMedication(db, archived, 2);
      const priorities = async () =>
        (await listActiveMedications(db)).filter((med) => med.isPriority).map((med) => med.id);

      await setPriorityMedication(db, first, 3);
      await setPriorityMedication(db, second, 4);
      expectEqual(await priorities(), [second], 'moved');
      await expectFailure(() => setPriorityMedication(db, 999, 5), /No active medication/, 'missing');
      await expectFailure(
        () => setPriorityMedication(db, archived, 5),
        /No active medication/,
        'archived',
      );
      expectEqual(await priorities(), [second], 'unchanged after failures');
      await expectFailure(
        () => sql(db, 'UPDATE medications SET is_priority = ? WHERE id = ?', [1, first]),
        UNIQUE_FAILED,
        'two priorities',
      );
      await archiveMedication(db, second, 6);
      await setPriorityMedication(db, first, 7);
      expectEqual(await priorities(), [first], 'after archiving the priority');
    },
  ],
  [
    'A failed transaction rolls back and the queue carries on',
    async (db) => {
      await expectFailure(
        () =>
          handleOf(db).transaction(async (tx) => {
            await tx.run('INSERT INTO daily_logs (log_date, created_at, updated_at) VALUES (?, ?, ?)', [
              '2026-01-01',
              1,
              1,
            ]);
            throw new Error('stop here');
          }),
        /stop here/,
        'transaction',
      );
      expectEqual(await value(db, 'SELECT COUNT(*) FROM daily_logs'), 0, 'rolled back');
      await saveDailyLog(db, '2026-01-02', { pain: 2 }, 1);
      expectEqual(await value(db, 'SELECT COUNT(*) FROM daily_logs'), 1, 'next write works');
    },
  ],
  [
    'A query issued during a transaction waits for it',
    async (db) => {
      for (const outcome of ['commit', 'rollback'] as const) {
        await sql(db, 'DELETE FROM daily_logs');
        const order: string[] = [];
        let announce = () => {};
        const inserted = new Promise<void>((resolve) => (announce = resolve));

        const transaction = handleOf(db)
          .transaction(async (tx) => {
            await tx.run('INSERT INTO daily_logs (log_date, created_at, updated_at) VALUES (?, ?, ?)', [
              '2026-01-01',
              1,
              1,
            ]);
            announce();
            await new Promise((resolve) => setTimeout(resolve, 100));
            order.push('transaction finished');
            if (outcome === 'rollback') throw new Error('stop here');
          })
          .catch((error: unknown) => {
            if (outcome === 'commit') throw error;
          });

        await inserted;
        const query = value(db, 'SELECT COUNT(*) FROM daily_logs').then((count) => {
          order.push('query finished');
          return count;
        });
        const [, count] = await Promise.all([transaction, query]);
        expectEqual(order, ['transaction finished', 'query finished'], `${outcome} order`);
        expectEqual(count, outcome === 'commit' ? 1 : 0, `${outcome} result`);
      }

      let leaked = async (): Promise<unknown> => undefined;
      await handleOf(db).transaction(async (tx) => {
        leaked = () => tx.getAll('SELECT 1');
      });
      await expectFailure(() => leaked(), /already finished/, 'handle used afterwards');
    },
  ],
  [
    'One record per dose slot; marking and unmarking',
    async (db) => {
      const id = await createMedication(db, { name: 'Sample', dose1Minute: 480 }, 1);
      const dose = { medicationId: id, date: '2026-01-01', slot: 1 as const, baseDueAt: 1000 };
      const first = await ensureDoseEvent(db, dose, 1);
      const again = await ensureDoseEvent(db, { ...dose, baseDueAt: 2000 }, 2);
      expectEqual([again.id, again.dueAt], [first.id, 1000], 'same record');
      expectEqual(await markDoseTaken(db, first.id, 1100, 3), true, 'first mark');
      expectEqual(await markDoseTaken(db, first.id, 1200, 4), false, 'double tap');
      expectEqual((await listDoseEventsByDate(db, '2026-01-01'))[0].takenAt, 1100, 'first time kept');
      await unmarkDoseTaken(db, first.id, 5);
      expectEqual((await listDoseEventsByDate(db, '2026-01-01'))[0].takenAt, null, 'unmarked');
    },
  ],
  [
    'Views: period days, starts, lengths and cycles',
    async (db) => {
      const log = (date: string, flow: number, cycleStartOverride: 0 | 1 | null = null) =>
        saveDailyLog(db, date, { flow, cycleStartOverride }, 1);
      await log('2026-01-01', 3);
      await log('2026-01-02', 4);
      await log('2026-01-03', 2);
      await log('2026-01-06', 2); // 3 days later: same run
      await log('2026-01-07', 1); // spotting: not a period day
      await log('2026-01-29', 3); // new cycle
      await log('2026-01-30', 2);
      await log('2026-02-03', 2); // 4 days later: new cycle
      await log('2026-02-05', 1, 1); // spotting marked as a new period

      expectEqual(
        await listPeriodDays(db),
        [
          '2026-01-01',
          '2026-01-02',
          '2026-01-03',
          '2026-01-06',
          '2026-01-29',
          '2026-01-30',
          '2026-02-03',
          '2026-02-05',
        ],
        'period days',
      );
      expectEqual(
        await listCycleStarts(db),
        ['2026-01-01', '2026-01-29', '2026-02-03', '2026-02-05'],
        'cycle starts',
      );
      expectEqual(
        (await listPeriods(db)).map((p) => [
          p.startDate,
          p.endDate,
          p.periodLength,
          p.nextStartDate,
          p.cycleLength,
        ]),
        [
          ['2026-01-01', '2026-01-06', 6, '2026-01-29', 28],
          ['2026-01-29', '2026-01-30', 2, '2026-02-03', 5],
          ['2026-02-03', '2026-02-03', 1, '2026-02-05', 2],
          ['2026-02-05', '2026-02-05', 1, null, null],
        ],
        'periods',
      );
    },
  ],
  [
    'Views: later bleeding marked "not a new period"',
    async (db) => {
      const log = (date: string, cycleStartOverride: 0 | null = null) =>
        saveDailyLog(db, date, { flow: 2, cycleStartOverride }, 1);
      await log('2026-01-01');
      await log('2026-01-02');
      await log('2026-01-15', 0); // after a gap, not a new period
      await log('2026-01-16');
      await log('2026-01-29');

      expectEqual((await listPeriodDays(db)).length, 5, 'bleeding stays logged');
      expectEqual(await listCycleStarts(db), ['2026-01-01', '2026-01-29'], 'cycle starts');
      expectEqual(
        (await listPeriods(db)).map((p) => [p.startDate, p.endDate, p.periodLength, p.cycleLength]),
        [
          ['2026-01-01', '2026-01-02', 2, 28],
          ['2026-01-29', '2026-01-29', 1, null],
        ],
        'periods',
      );
    },
  ],
  [
    'Views: first ever period day marked "not a new period"',
    async (db) => {
      await saveDailyLog(db, '2026-01-01', { flow: 3, cycleStartOverride: 0 }, 1);
      await saveDailyLog(db, '2026-01-02', { flow: 3 }, 1);
      await saveDailyLog(db, '2026-02-01', { flow: 3 }, 1);
      expectEqual((await listPeriodDays(db)).length, 3, 'period days');
      expectEqual(await listCycleStarts(db), ['2026-02-01'], 'cycle starts');
      expectEqual(
        (await listPeriods(db)).map((p) => [p.startDate, p.endDate, p.periodLength]),
        [['2026-02-01', '2026-02-01', 1]],
        'periods',
      );
    },
  ],
];

/** Runs every check on its own freshly created throwaway database. */
export async function runChecks(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const [name, run] of CHECKS) {
    let db: Database | null = null;
    try {
      await removeDatabase(CHECK_DB);
      db = await openDatabase(CHECK_DB);
      await run(db);
      results.push({ name, passed: true, detail: '' });
    } catch (error) {
      results.push({ name, passed: false, detail: String(error) });
    } finally {
      if (db) await closeDatabase(db).catch(() => undefined);
    }
  }
  await removeDatabase(CHECK_DB);
  return results;
}

/** Step 1 of the restart check. Force-close the app afterwards. */
export async function writeRestartMarker(): Promise<string> {
  await removeDatabase(PERSIST_DB);
  const db = await openDatabase(PERSIST_DB);
  const writtenAt = new Date();
  try {
    await saveDailyLog(db, PERSIST_DATE, { flow: 3, pain: 7, symptomIds: [1, 4] }, writtenAt.getTime());
  } finally {
    await closeDatabase(db);
  }
  return `Marker written at ${writtenAt.toLocaleTimeString()}. Now force-close Expo Go, reopen and tap Verify.`;
}

/** Step 2: run after the app has been restarted. */
export async function verifyRestartMarker(): Promise<CheckResult> {
  const name = 'Data survives an app restart (throwaway database)';
  const db = await openDatabase(PERSIST_DB);
  try {
    const log = await getDailyLog(db, PERSIST_DATE);
    expectEqual(log && [log.flow, log.pain, log.symptomIds], [3, 7, [1, 4]], 'marker');
    const writtenAt = Number(await value(db, 'SELECT created_at FROM daily_logs'));
    return { name, passed: true, detail: `Written at ${new Date(writtenAt).toLocaleTimeString()}` };
  } catch (error) {
    return { name, passed: false, detail: String(error) };
  } finally {
    await closeDatabase(db);
  }
}
