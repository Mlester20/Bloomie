import { assertLocalDate } from '../../domain/dates';
import { handleOf, type Database } from '../connection';

export interface Profile {
  nickname: string;
  ageYears: number;
  ageRecordedOn: string;
}

export async function getProfile(db: Database): Promise<Profile | null> {
  return handleOf(db).getFirst<Profile>(
    `SELECT nickname, age_years AS ageYears, age_recorded_on AS ageRecordedOn
     FROM profile WHERE id = ?`,
    [1],
  );
}

export async function saveProfile(db: Database, profile: Profile, now: number): Promise<void> {
  assertLocalDate(profile.ageRecordedOn);
  await handleOf(db).run(
    `INSERT INTO profile (id, nickname, age_years, age_recorded_on, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       nickname = excluded.nickname,
       age_years = excluded.age_years,
       age_recorded_on = excluded.age_recorded_on,
       updated_at = excluded.updated_at`,
    [1, profile.nickname.trim(), profile.ageYears, profile.ageRecordedOn, now, now],
  );
}
