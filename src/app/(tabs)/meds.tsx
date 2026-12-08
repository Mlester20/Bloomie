import { router } from 'expo-router';
import { Lock, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import type { StatusDose } from '@/domain/doses';
import { MedicationItem } from '@/features/meds/components/medication-item';
import { ReminderBanner } from '@/features/meds/components/reminder-banner';
import { TimeDialog } from '@/features/meds/components/time-dialog';
import { useMedsStore } from '@/features/meds/meds-store';
import { useDoseActions } from '@/features/meds/use-dose-actions';
import { useMeds, type MedicationWithDoses } from '@/features/meds/use-meds';
import colors from '@/theme/colors';

/** The clock starts at the due time, or now if that has not come yet. */
function startingMinute(dose: StatusDose): number {
  const start = new Date(Math.min(dose.dueAt, Date.now()));
  return start.getHours() * 60 + start.getMinutes();
}

export default function MedsScreen() {
  const { data, loadError, refresh } = useMeds();
  const store = useMedsStore();
  const { markAt, undo, run } = useDoseActions(refresh);
  const [chosen, setChosen] = useState<number | null>(null);
  const [entering, setEntering] = useState<{
    medication: MedicationWithDoses;
    dose: StatusDose;
    minute: number;
  } | null>(null);

  const medications = data?.active ?? [];
  // The tapped one; otherwise the priority medication, which is listed first.
  const expanded = medications.find((m) => m.id === chosen)?.id ?? medications[0]?.id;

  function change(medication: MedicationWithDoses, changes: Partial<MedicationWithDoses>) {
    run(() => store.save(medication.id, { ...medication, ...changes }));
  }

  function enterTime(medication: MedicationWithDoses, dose: StatusDose) {
    setEntering({ medication, dose, minute: startingMinute(dose) });
  }

  return (
    <View className="flex-1 bg-background">
      <Screen
        title="Meds & Pills"
        action={
          <Pressable
            role="button"
            onPress={() => router.push('/med-form')}
            className="min-h-[48px] flex-row items-center gap-1 rounded-full bg-primary px-4 active:bg-blush">
            <Plus size={16} color={colors.ink} />
            <Text className="font-inter-semibold text-[13px] text-ink">Add Med</Text>
          </Pressable>
        }>
        {medications.some((medication) => medication.remindersEnabled) ? <ReminderBanner /> : null}

        {loadError ? (
          <Card className="gap-3">
            <Text className="font-inter text-sm text-crimson">Could not load your medications.</Text>
            <Button label="Try again" variant="secondary" onPress={refresh} />
          </Card>
        ) : null}

        {data && medications.length === 0 ? (
          <Card className="gap-3">
            <Text className="font-inter text-sm text-mauve">No medications yet.</Text>
            <Button label="Add Med" Icon={Plus} onPress={() => router.push('/med-form')} />
          </Card>
        ) : null}

        {data
          ? medications.map((medication) => (
              <MedicationItem
                key={medication.id}
                medication={medication}
                now={data.now}
                today={data.today}
                expanded={medication.id === expanded}
                onExpand={() => setChosen(medication.id)}
                onEdit={() =>
                  router.push({ pathname: '/med-form', params: { id: String(medication.id) } })
                }
                onAutoShift={(autoShift) => change(medication, { autoShift })}
                onReminders={(remindersEnabled) => change(medication, { remindersEnabled })}
                onPriority={(on) => {
                  // Keeps this card open after the list re-orders.
                  setChosen(medication.id);
                  run(() => store.setPriority(on ? medication.id : null));
                }}
                onEnterTime={(dose) => enterTime(medication, dose)}
                onUndo={undo}
              />
            ))
          : null}

        <View className="flex-row items-center justify-center gap-1.5">
          <Lock size={12} color={colors.mauve} />
          <Text className="font-inter text-xs text-mauve">Reminders stay on this device.</Text>
        </View>
      </Screen>

      {entering ? (
        <TimeDialog
          minute={entering.minute}
          onPick={(minute) => markAt(entering.medication, entering.dose, minute)}
          onClose={() => setEntering(null)}
        />
      ) : null}
    </View>
  );
}
