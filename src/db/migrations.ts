import { handleOf, type Database, type Executor } from './connection';

// A real date: right shape, and unchanged when SQLite recalculates it.
// (date('2026-02-30', '+0 days') gives 2026-03-02.)
const realDate = (column: string) =>
  `${column} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(${column}, '+0 days') IS ${column}`;

const VERSION_1 = `
CREATE TABLE profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nickname TEXT NOT NULL CHECK (length(trim(nickname)) BETWEEN 1 AND 30),
  age_years INTEGER NOT NULL CHECK (age_years BETWEEN 8 AND 99),
  age_recorded_on TEXT NOT NULL CHECK (${realDate('age_recorded_on')}),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE daily_logs (
  log_date TEXT NOT NULL PRIMARY KEY CHECK (${realDate('log_date')}),
  flow INTEGER CHECK (flow BETWEEN 0 AND 4),
  pads_used INTEGER NOT NULL DEFAULT 0 CHECK (pads_used BETWEEN 0 AND 50),
  clots INTEGER CHECK (clots BETWEEN 0 AND 2),
  pain INTEGER CHECK (pain BETWEEN 0 AND 10),
  cycle_start_override INTEGER CHECK (cycle_start_override IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (cycle_start_override IS NOT 1 OR (flow IS NOT NULL AND flow >= 1))
) STRICT;

CREATE TABLE symptoms (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL
) STRICT;

CREATE TABLE daily_log_symptoms (
  log_date TEXT NOT NULL REFERENCES daily_logs (log_date) ON DELETE CASCADE,
  symptom_id INTEGER NOT NULL REFERENCES symptoms (id) ON DELETE RESTRICT,
  PRIMARY KEY (log_date, symptom_id)
) STRICT;

CREATE TABLE medications (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('hormonal', 'metformin', 'supplement', 'other')),
  dose_text TEXT,
  dose1_minute INTEGER NOT NULL CHECK (dose1_minute BETWEEN 0 AND 719),
  auto_shift INTEGER NOT NULL DEFAULT 1 CHECK (auto_shift IN (0, 1)),
  reminders_enabled INTEGER NOT NULL DEFAULT 1 CHECK (reminders_enabled IN (0, 1)),
  is_priority INTEGER NOT NULL DEFAULT 0 CHECK (is_priority IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER
) STRICT;

-- AUTOINCREMENT: the id also identifies the reminder, so it must never be reused.
CREATE TABLE dose_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medication_id INTEGER NOT NULL REFERENCES medications (id) ON DELETE RESTRICT,
  dose_date TEXT NOT NULL CHECK (${realDate('dose_date')}),
  slot INTEGER NOT NULL CHECK (slot IN (1, 2)),
  base_due_at INTEGER NOT NULL,
  due_at INTEGER NOT NULL,
  taken_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (medication_id, dose_date, slot)
) STRICT;

CREATE INDEX daily_logs_heavy_or_clot ON daily_logs (log_date) WHERE flow = 4 OR clots >= 1;
CREATE INDEX daily_log_symptoms_by_symptom ON daily_log_symptoms (symptom_id, log_date);
CREATE UNIQUE INDEX medications_one_priority ON medications (is_priority)
  WHERE is_priority = 1 AND archived_at IS NULL;
CREATE INDEX dose_events_by_date ON dose_events (dose_date);
CREATE INDEX dose_events_by_medication_due ON dose_events (medication_id, due_at);
CREATE INDEX dose_events_open_by_due ON dose_events (due_at) WHERE taken_at IS NULL;

CREATE VIEW period_days AS
SELECT log_date, cycle_start_override
FROM daily_logs
WHERE flow >= 2 OR cycle_start_override = 1;

CREATE VIEW cycle_starts AS
SELECT log_date AS start_date
FROM (
  SELECT log_date, cycle_start_override, LAG(log_date) OVER (ORDER BY log_date) AS previous_date
  FROM period_days
)
WHERE cycle_start_override = 1
   OR (cycle_start_override IS NOT 0
       AND (previous_date IS NULL OR julianday(log_date) - julianday(previous_date) > 3));

-- end_date is the last day of the unbroken run from the start (gaps of at most 3 days),
-- and always before the next start.
CREATE VIEW periods AS
WITH
  breaks AS (
    SELECT log_date
    FROM (SELECT log_date, LAG(log_date) OVER (ORDER BY log_date) AS previous_date FROM period_days)
    WHERE julianday(log_date) - julianday(previous_date) > 3
  ),
  starts AS (
    SELECT start_date, LEAD(start_date) OVER (ORDER BY start_date) AS next_start_date
    FROM cycle_starts
  ),
  bounded AS (
    SELECT
      s.start_date,
      s.next_start_date,
      (SELECT MIN(b.log_date) FROM breaks b WHERE b.log_date > s.start_date) AS break_date
    FROM starts s
  ),
  ended AS (
    SELECT
      b.start_date,
      b.next_start_date,
      (SELECT MAX(p.log_date) FROM period_days p
        WHERE p.log_date >= b.start_date
          AND (b.break_date IS NULL OR p.log_date < b.break_date)
          AND (b.next_start_date IS NULL OR p.log_date < b.next_start_date)) AS end_date
    FROM bounded b
  )
SELECT
  start_date,
  end_date,
  CAST(julianday(end_date) - julianday(start_date) AS INTEGER) + 1 AS period_length,
  next_start_date,
  CAST(julianday(next_start_date) - julianday(start_date) AS INTEGER) AS cycle_length
FROM ended;

INSERT INTO symptoms (id, code, label, sort_order) VALUES
  (1, 'mood_swings', 'Mood Swings', 1),
  (2, 'bloating', 'Bloating', 2),
  (3, 'tiredness', 'Tiredness', 3),
  (4, 'cramps', 'Cramps', 4),
  (5, 'acne', 'Acne', 5),
  (6, 'cravings', 'Cravings', 6),
  (7, 'headache', 'Headache', 7);
`;

// Adds once-daily medications. SQLite cannot change a CHECK, so medications is rebuilt (with
// foreign keys off, or dropping it would fail). No view uses either table.
const VERSION_2 = `
CREATE TABLE medications_new (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('hormonal', 'metformin', 'supplement', 'other')),
  dose_text TEXT,
  schedule TEXT NOT NULL DEFAULT 'twice_daily' CHECK (schedule IN ('twice_daily', 'once_daily')),
  dose1_minute INTEGER NOT NULL,
  auto_shift INTEGER NOT NULL DEFAULT 1 CHECK (auto_shift IN (0, 1)),
  reminders_enabled INTEGER NOT NULL DEFAULT 1 CHECK (reminders_enabled IN (0, 1)),
  is_priority INTEGER NOT NULL DEFAULT 0 CHECK (is_priority IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,
  CHECK (dose1_minute BETWEEN 0 AND CASE schedule WHEN 'once_daily' THEN 1439 ELSE 719 END)
) STRICT;

INSERT INTO medications_new
  (id, name, category, dose_text, dose1_minute, auto_shift, reminders_enabled, is_priority,
   created_at, updated_at, archived_at)
SELECT id, name, category, dose_text, dose1_minute, auto_shift, reminders_enabled, is_priority,
  created_at, updated_at, archived_at
FROM medications;

DROP TABLE medications;
ALTER TABLE medications_new RENAME TO medications;

CREATE UNIQUE INDEX medications_one_priority ON medications (is_priority)
  WHERE is_priority = 1 AND archived_at IS NULL;

-- The schedule a dose was made under, so history stays right after a medication is switched.
ALTER TABLE dose_events ADD COLUMN schedule TEXT NOT NULL DEFAULT 'twice_daily'
  CHECK (schedule IN ('twice_daily', 'once_daily'));
`;

// Append new versions; never edit one that has shipped.
const MIGRATIONS = [{ sql: VERSION_1 }, { sql: VERSION_2, rebuildsTables: true }];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: Database): Promise<void> {
  const handle = handleOf(db);
  const row = await handle.getFirst<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current > SCHEMA_VERSION) {
    // Never wipe: this database was written by a newer version of Bloomi.
    throw new Error(`Database version ${current} is newer than this app (${SCHEMA_VERSION})`);
  }

  for (let version = current + 1; version <= SCHEMA_VERSION; version++) {
    const { sql, rebuildsTables = false } = MIGRATIONS[version - 1] as {
      sql: string;
      rebuildsTables?: boolean;
    };
    const apply = async (tx: Executor) => {
      await tx.exec(sql);
      if (rebuildsTables && (await tx.getAll('PRAGMA foreign_key_check')).length > 0) {
        throw new Error(`Migration ${version} would break a reference`);
      }
      // PRAGMA cannot take parameters; `version` is our own loop counter.
      await tx.exec(`PRAGMA user_version = ${version}`);
    };
    // The new version is saved only if everything above passed and the transaction commits.
    await (rebuildsTables ? handle.rebuildTransaction(apply) : handle.transaction(apply));
  }
}
