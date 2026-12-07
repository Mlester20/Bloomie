// Web is a layout preview only: nothing is saved, and a reload starts again. There are no
// database views here, so no period is ever reported.
// This must not import anything that loads expo-sqlite.
import type { DailyLog } from '@/db/repositories/daily-logs';

import { applyChanges, emptyLog, type DayStore } from './day-controller';

const logs = new Map<string, DailyLog>();

const SYMPTOMS = [
  'Mood Swings',
  'Bloating',
  'Tiredness',
  'Cramps',
  'Acne',
  'Cravings',
  'Headache',
].map((label, index) => ({
  id: index + 1,
  code: label.toLowerCase().replace(' ', '_'),
  label,
}));

const store: DayStore = {
  load: async (date) => ({ log: logs.get(date) ?? null, periods: [], symptoms: SYMPTOMS }),
  save: async (date, changes) => {
    logs.set(date, applyChanges(logs.get(date) ?? emptyLog(date), changes));
  },
};

export function previewLogs(from: string, to: string): DailyLog[] {
  return [...logs.values()].filter((log) => log.date >= from && log.date <= to);
}

export const previewSymptoms = SYMPTOMS;

export function clearPreviewLogs() {
  logs.clear();
}

export function useDayStore(): DayStore {
  return store;
}
