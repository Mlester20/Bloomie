// Web is a layout preview only: logs are in memory, and without the database views there are
// no period days. This must not import anything that loads expo-sqlite.
import { previewLogs, previewSymptoms } from '../today/day-store.web';
import type { CalendarStore } from './calendar-store';

const store: CalendarStore = {
  load: async (from, to) => ({
    logs: previewLogs(from, to),
    periodDays: [],
    periods: [],
    symptoms: previewSymptoms,
  }),
};

export function useCalendarStore(): CalendarStore {
  return store;
}
