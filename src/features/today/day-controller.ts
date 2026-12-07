// Loading and editing for one day on screen (Today or the editor). No React and no SQLite here.
import type { DailyLog, DailyLogChanges, Symptom } from '../../db/repositories/daily-logs';
import { cycleDay, newPeriodState, type NewPeriodState, type PeriodSpan } from '../../domain/cycle';

import type { DaySaver } from './day-saver';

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

/** Mirrors saveDailyLog: without flow there is no override. */
export function applyChanges(log: DailyLog, changes: DailyLogChanges): DailyLog {
  const next = { ...log, ...changes };
  if (changes.cycleStartOverride === undefined && (next.flow === null || next.flow < 1)) {
    next.cycleStartOverride = null;
  }
  return next;
}

export function createDayController(store: DayStore, saver: DaySaver, firstDate: string) {
  let date = firstDate;
  let state: DayState = { data: null, symptoms: [], loadError: null };
  // Changes when something makes an earlier load out of date.
  let version = 0;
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
          log: applyChanges(saved, saver.pending(target) ?? {}),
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

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    /** Reload after every save or retry, from this screen or another. */
    connect: () => saver.subscribe(() => void refresh()),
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
      return saver.save(shownDate, changes);
    },
  };
}
