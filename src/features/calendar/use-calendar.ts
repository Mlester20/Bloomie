import { useCallback, useEffect, useRef, useState } from 'react';

import { useDaySaver } from '@/features/today/day-saver-context';
import { useRefreshOnReturn } from '@/features/today/use-today';

import { useCalendarStore, type CalendarRecords } from './calendar-store';

type Loaded = CalendarRecords & { from: string; to: string };

/** The records for the visible range. `data` is null until that range has been read. */
export function useCalendar(from: string, to: string) {
  const store = useCalendarStore();
  const saver = useDaySaver();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(() => {
    const ticket = ++latest.current;
    store.load(from, to).then(
      (records) => {
        if (ticket !== latest.current) return;
        setLoaded({ ...records, from, to });
        setLoadError(null);
      },
      (error: unknown) => {
        console.warn('Bloomi could not load the calendar', error);
        if (ticket === latest.current) setLoadError(String(error));
      },
    );
  }, [store, from, to]);

  // A save or retry from any screen.
  useEffect(() => saver.subscribe(refresh), [saver, refresh]);
  useRefreshOnReturn(refresh);

  const data = loaded && loaded.from === from && loaded.to === to ? loaded : null;
  return { data, loadError, refresh };
}
