import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { monthGrid, selectionForMonth } from '@/domain/calendar';
import { cycleDay } from '@/domain/cycle';
import { addMonths, startOfMonth } from '@/domain/dates';
import { dayStatusText } from '@/domain/doses';
import { predictNextPeriod, type Prediction } from '@/domain/prediction';
import { DetailsCard } from '@/features/calendar/details-card';
import { MonthCard } from '@/features/calendar/month-card';
import { useCalendar } from '@/features/calendar/use-calendar';
import { useMeds } from '@/features/meds/use-meds';
import { UnsavedBanner } from '@/features/today/components/unsaved-banner';
import { applyChanges, emptyLog } from '@/features/today/day-controller';
import { useDaySaver, useUnsavedDates } from '@/features/today/day-saver-context';
import { useToday } from '@/features/today/use-today';

const NOTES: Record<Prediction['status'], string | null> = {
  estimate: null,
  'not-enough': 'Predictions appear after 2 completed cycles.',
  passed: 'No prediction until your next period is logged.',
};

export default function CalendarScreen() {
  const today = useToday();
  const [selected, setSelected] = useState(today);
  const month = startOfMonth(selected);
  const weeks = monthGrid(month);
  const { data, loadError, refresh } = useCalendar(weeks[0][0], weeks[weeks.length - 1][6]);
  const { data: meds } = useMeds(selected);
  const saver = useDaySaver();
  // Re-draws when something fails to save, so the card can show it.
  useUnsavedDates();

  const prediction = data ? predictNextPeriod(data.periods, today) : null;
  const periodDays = new Set(data?.periodDays);
  const logs = new Map(data?.logs.map((log) => [log.date, log]));

  const isPredicted = (date: string) =>
    prediction?.status === 'estimate' &&
    date >= prediction.startDate &&
    date <= prediction.endDate &&
    !periodDays.has(date);

  // Includes changes that failed to save, as Today does.
  const selectedLog = applyChanges(
    logs.get(selected) ?? emptyLog(selected),
    saver.pending(selected) ?? {},
  );

  // Archived medications are included: the dates before they were archived keep their history.
  const doseLines = meds?.medications.flatMap((medication) => {
    const doses = medication.doses.filter((dose) => dose.date === selected);
    return doses.length > 0 ? [`${medication.name}: ${dayStatusText(doses)}`] : [];
  });
  let medsText = '…';
  if (doseLines) {
    const none = selected > today ? 'Not due yet' : 'No doses scheduled';
    medsText = doseLines.join('\n') || none;
  }

  return (
    <View className="flex-1 bg-background">
      <Screen title="Cycle Calendar">
        <MonthCard
          month={month}
          weeks={weeks}
          selected={selected}
          today={today}
          marksFor={(date) => ({
            period: periodDays.has(date),
            clots: (logs.get(date)?.clots ?? 0) > 0,
            predicted: isPredicted(date),
          })}
          // A greyed date belongs to another month, so selecting it moves there.
          onSelect={setSelected}
          onStep={(step) => setSelected(selectionForMonth(addMonths(month, step), today))}
          note={prediction ? NOTES[prediction.status] : null}
        />
        {data ? (
          <DetailsCard
            log={selectedLog}
            symptoms={data.symptoms}
            today={today}
            cycleDay={selected > today ? null : cycleDay(data.periods, selected)}
            predicted={isPredicted(selected)}
            meds={medsText}
            onEdit={() => router.push({ pathname: '/day/[date]', params: { date: selected } })}
          />
        ) : null}
      </Screen>

      <UnsavedBanner loadError={loadError} onReload={refresh} />
    </View>
  );
}
