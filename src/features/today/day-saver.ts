// One saver for the whole app. It keeps what failed to save, filed under the date it belongs to,
// so a retry can only ever write to that date, whichever screen asks for it.
//
// Saves are handed to the store in tap order, and the database queue keeps that order.
import type { DailyLogChanges } from '../../db/repositories/daily-logs';

type Save = (date: string, changes: DailyLogChanges) => Promise<void>;

export function createDaySaver(save: Save) {
  const failed = new Map<string, DailyLogChanges>();
  const listeners = new Set<() => void>();
  let snapshot: { unsavedDates: string[] } = { unsavedDates: [] };

  function publish() {
    snapshot = { unsavedDates: [...failed.keys()].sort() };
    listeners.forEach((listener) => listener());
  }

  function forget(date: string, changes: DailyLogChanges) {
    const left: DailyLogChanges = { ...failed.get(date) };
    for (const key of Object.keys(changes) as (keyof DailyLogChanges)[]) delete left[key];
    // A saved "no flow" also removed the override, so an older one must not be retried.
    if (changes.flow !== undefined && (changes.flow === null || changes.flow < 1)) {
      delete left.cycleStartOverride;
    }
    if (Object.keys(left).length === 0) failed.delete(date);
    else failed.set(date, left);
  }

  /** Never rejects. Listeners are told when the save has either worked or been filed. */
  function write(date: string, changes: DailyLogChanges): Promise<void> {
    return save(date, changes)
      .then(
        () => forget(date, changes),
        (error: unknown) => {
          console.warn('Bloomi could not save the day', error);
          failed.set(date, { ...failed.get(date), ...changes });
        },
      )
      .then(publish);
  }

  return {
    save: write,
    retry(): Promise<void> {
      return Promise.all([...failed].map(([date, changes]) => write(date, changes))).then(
        () => undefined,
      );
    },
    pending: (date: string): DailyLogChanges | undefined => failed.get(date),
    clear() {
      failed.clear();
      publish();
    },
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type DaySaver = ReturnType<typeof createDaySaver>;
