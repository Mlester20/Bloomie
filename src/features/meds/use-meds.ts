import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Medication } from '@/db/repositories/medications';
import { addDays, toLocalDate } from '@/domain/dates';
import { withStatus, type StatusDose } from '@/domain/doses';

import { useMedsStore, type MedsRecords } from './meds-store';

export type MedicationWithDoses = Medication & { doses: StatusDose[] };

/**
 * Medications with their doses and statuses. Without a date: yesterday to tomorrow, for Today and
 * Meds. With one: that date and the day after. Reloads on focus, on return to the app, and at each
 * new minute, so countdowns, statuses, midnight and clock changes are all picked up.
 */
export function useMeds(date?: string) {
  const store = useMedsStore();
  const [loaded, setLoaded] = useState<(MedsRecords & { now: number; date?: string }) | null>(null);
  const [loadError, setLoadError] = useState(false);
  const ticket = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++ticket.current;
    const now = Date.now();
    const today = toLocalDate(new Date(now));
    try {
      const records = await store.load(date ?? addDays(today, -1), addDays(date ?? today, 1), now);
      if (mine !== ticket.current) return;
      setLoaded({ ...records, now, date });
      setLoadError(false);
    } catch (error) {
      console.warn('Could not load medications', error);
      if (mine === ticket.current) setLoadError(true);
    }
  }, [store, date]);

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      const tick = () => {
        clearTimeout(timer);
        refresh();
        timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
      };
      tick();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') tick();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [refresh]),
  );

  const data = useMemo(() => {
    if (!loaded || loaded.date !== date) return null;
    const doses = withStatus(loaded.doses, loaded.now);
    const medications: MedicationWithDoses[] = loaded.medications.map((medication) => ({
      ...medication,
      doses: doses.filter((dose) => dose.medicationId === medication.id),
    }));
    return {
      now: loaded.now,
      today: toLocalDate(new Date(loaded.now)),
      medications,
      active: medications.filter((medication) => medication.archivedAt === null),
    };
  }, [loaded, date]);

  return { data, loadError, refresh };
}
