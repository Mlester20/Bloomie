// What is logged for the selected date.
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import type { DailyLog, Symptom } from '@/db/repositories/daily-logs';
import { formatDate, formatDayMonth } from '@/domain/dates';
import { describeDay, hasEntries } from '@/domain/day-text';

type Props = {
  log: DailyLog;
  symptoms: Symptom[];
  today: string;
  cycleDay: number | null;
  predicted: boolean;
  /** One line per medication, or why there are none. */
  meds: string;
  onEdit: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text className="font-inter-medium text-[13px] text-ink">{label}</Text>
      <View className="shrink rounded-2xl bg-background px-3 py-1">
        <Text className="text-right font-inter text-[13px] text-ink">{value}</Text>
      </View>
    </View>
  );
}

export function DetailsCard({ log, symptoms, today, cycleDay, predicted, meds, onEdit }: Props) {
  const future = log.date > today;
  const logged = hasEntries(log);
  const sameYear = log.date.slice(0, 4) === today.slice(0, 4);
  const day = sameYear ? formatDayMonth(log.date) : formatDate(log.date);
  const text = describeDay(log, symptoms);

  return (
    <Card className="gap-3">
      <Text accessibilityRole="header" className="font-inter-semibold text-base text-ink">
        {cycleDay === null ? day : `${day} • Cycle Day ${cycleDay}`}
      </Text>
      <View className="h-[1px] bg-blush" />
      {predicted ? (
        <Text className="font-inter text-[13px] text-crimson">Predicted period (estimate)</Text>
      ) : null}
      {logged ? (
        <>
          <Row label="Flow & Pads" value={text.flowAndPads} />
          <Row label="Blood Clots" value={text.clots} />
          <Row label="Pain" value={text.pain} />
          <Row label="Symptoms" value={text.symptoms} />
        </>
      ) : (
        <Text className="font-inter text-sm text-mauve">Nothing logged</Text>
      )}
      <Row label="Meds" value={meds} />
      {future ? (
        <Text className="font-inter text-xs text-mauve">Future dates cannot be edited.</Text>
      ) : (
        <Button label={logged ? 'Edit day' : 'Log this day'} variant="secondary" onPress={onEdit} />
      )}
    </Card>
  );
}
