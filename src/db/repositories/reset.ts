// "Delete all data" from Settings. Only ever run after the user confirms.
import { handleOf, type Database } from '../connection';

/** Empties every table except the fixed symptom list, or changes nothing. */
export async function deleteAllData(db: Database): Promise<void> {
  await handleOf(db).transaction(async (tx) => {
    // Children first: dose events restrict deleting their medication.
    await tx.run('DELETE FROM dose_events');
    await tx.run('DELETE FROM medications');
    await tx.run('DELETE FROM daily_log_symptoms');
    await tx.run('DELETE FROM daily_logs');
    await tx.run('DELETE FROM profile');
  });
}
