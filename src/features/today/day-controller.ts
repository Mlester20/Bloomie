// Loading and autosave for the day on screen. No React and no SQLite in here.
//
// Saves are handed to the store in tap order, and the database queue keeps that order. A failed
// change stays on screen and is remembered with its date until a later save or a retry stores it.
import type { DailyLog, DailyLogChanges, Symptom } from '../../db/repositories/daily-logs';
import { cycleDay, newPeriodState, type NewPeriodState, type PeriodSpan } from '../../domain/cycle';

export interface DayStore {
  load(date: string): Promise<{ log: DailyLog | null; periods: PeriodSpan[]; symptoms: Symptom[] }>;
  save(date: string, changes: DailyLogChanges): Promise<void>;
}

export interface DayData {
  date: string;
  /** What is on screen, including changes that are still saving or failed to save. */
  log: DailyLog;
  /** Both of these describe what is saved. */
  cycleDay: number | null;
  newPeriod: NewPeriodState | null;
}

export interface DayState {
  data: DayData | null;
  symptoms: Symptom[];
  unsavedDates: string[];
  loadError: string | null;
}

export const emptyLog = (date: string): DailyLog => ({
  date,
  flow: null,
  padsUsed: 0,
  clots: null,
  pain: null,
  cycleStartOverride: null,
  symptomIds: [],
});

const hasNoFlow = (flow: number | null) => flow === null || flow < 1;

/** Mirrors saveDailyLog: without flow there is no override. */
export function applyChanges(log: DailyLog, changes: DailyLogChanges): DailyLog {
  const next = { ...log, ...changes };
  if (changes.cycleStartOverride === undefined && hasNoFlow(next.flow)) {
    next.cycleStartOverride = null;
  }
  return next;
}

export function createDayController(store: DayStore, firstDate: string) {
  let date = firstDate;
  let state: DayState = { data: null, symptoms: [], unsavedDates: [], loadError: null };
  // Changes when something makes an earlier load out of date.
  let version = 0;
  const failed = new Map<string, DailyLogChanges>();
  const listeners = new Set<() => void>();

  function set(patch: Partial<DayState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  async function refresh(): Promise<void> {
    const ticket = ++version;
    const target = date;
    try {
      const { log, periods, symptoms } = await store.load(target);
      if (ticket !== version) return;
      const saved = log ?? emptyLog(target);
      set({
        data: {
          date: target,
          log: applyChanges(saved, failed.get(target) ?? {}),
          cycleDay: cycleDay(periods, target),
          newPeriod: newPeriodState(periods, target, saved.flow, saved.cycleStartOverride),
        },
        symptoms,
        loadError: null,
      });
    } catch (error) {
      console.warn('Bloomi could not load the day', error);
      if (ticket === version) set({ loadError: String(error) });
    }
  }

  function forget(target: string, changes: DailyLogChanges) {
    const left: DailyLogChanges = { ...failed.get(target) };
    for (const key of Object.keys(changes) as (keyof DailyLogChanges)[]) delete left[key];
    // A saved "no flow" also removed the override, so an older one must not be retried.
    if (changes.flow !== undefined && hasNoFlow(changes.flow)) delete left.cycleStartOverride;
    if (Object.keys(left).length === 0) failed.delete(target);
    else failed.set(target, left);
  }

  function write(target: string, changes: DailyLogChanges): Promise<void> {
    return store
      .save(target, changes)
      .then(
        () => forget(target, changes),
        (error: unknown) => {
          console.warn('Bloomi could not save the day', error);
          failed.set(target, { ...failed.get(target), ...changes });
        },
      )
      .then(() => {
        set({ unsavedDates: [...failed.keys()].sort() });
        return refresh();
      });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    setDate(next: string): Promise<void> {
      date = next;
      return refresh();
    },
    /**
     * `change` receives what is on screen now, so quick repeated taps build on each other.
     * `shownDate` is the date the user was looking at; the save goes there or nowhere.
     */
    edit(shownDate: string, change: (log: DailyLog) => DailyLogChanges | null): Promise<void> {
      const data = state.data;
      if (!data || data.date !== shownDate || shownDate !== date) return Promise.resolve();
      const changes = change(data.log);
      if (!changes) return Promise.resolve();
      version++;
      set({ data: { ...data, log: applyChanges(data.log, changes) } });
      return write(shownDate, changes);
    },
    retry(): Promise<void> {
      return Promise.all([...failed].map(([target, changes]) => write(target, changes))).then(
        () => undefined,
      );
    },
  };
}

export type DayController = ReturnType<typeof createDayController>;
