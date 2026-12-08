// Today's medication: the priority one, otherwise the one due soonest.
import { router } from 'expo-router';
import { Pill, Plus } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import {
  activeDose,
  cardMedication,
  countdown,
  doseName,
  dosesForToday,
  markLabel,
  STATUS_LABELS,
} from '@/domain/doses';
import { DoseChip } from '@/features/meds/components/dose-chip';
import { ReminderBanner } from '@/features/meds/components/reminder-banner';
import { useDoseActions } from '@/features/meds/use-dose-actions';
import { useMeds } from '@/features/meds/use-meds';
import colors from '@/theme/colors';

export function MedicationCard() {
  const { data, loadError, refresh } = useMeds();
  const { mark, undo } = useDoseActions(refresh);

  const medication = data ? cardMedication(data.active) : null;
  const dose = medication ? activeDose(medication.doses) : null;
  const line = data && dose ? countdown(dose, data.now) : null;

  const reminding = data?.active.some((item) => item.remindersEnabled) ?? false;

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-2">
          <Pill size={18} color={colors.crimson} />
          <Text accessibilityRole="header" className="font-inter-semibold text-[15px] text-ink">
            Medication
          </Text>
        </View>
        {medication ? (
          <Text className="font-inter text-xs text-mauve">
            {medication.schedule === 'once_daily' ? 'Daily' : 'Every 12 hours'}
          </Text>
        ) : null}
      </View>

      {loadError ? (
        <>
          <Text className="font-inter text-sm text-crimson">Could not load your medications.</Text>
          <Button label="Try again" variant="secondary" onPress={refresh} />
        </>
      ) : null}

      {data && !medication ? (
        <>
          <Text className="font-inter text-sm text-mauve">No medications yet.</Text>
          <Button label="Add Med" Icon={Plus} onPress={() => router.navigate('/meds')} />
        </>
      ) : null}

      {data && medication ? (
        <>
          <Text className="font-inter-medium text-[13px] text-mauve">{medication.name}</Text>
          {line ? (
            <View className="gap-2">
              <Text className="font-inter-semibold text-[15px] text-ink">{line.text}</Text>
              <View className="h-1 overflow-hidden rounded-full bg-blush">
                <View className="h-1 bg-primary" style={{ width: `${line.progress * 100}%` }} />
              </View>
            </View>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            {dosesForToday(medication.doses, data.now).map((shown) => (
              <DoseChip
                key={shown.id}
                status={shown.status}
                label={`${doseName(shown, data.today)} ${STATUS_LABELS[shown.status]}`}
                hint={shown.takenAt === null ? undefined : 'Undo'}
                onPress={shown.takenAt === null ? undefined : () => undo(shown)}
              />
            ))}
          </View>
          {dose ? (
            <Button
              label={markLabel(dose, data.today)}
              Icon={Plus}
              onPress={() => mark(medication, dose)}
            />
          ) : null}
        </>
      ) : null}

      {reminding ? <ReminderBanner /> : null}
    </Card>
  );
}
