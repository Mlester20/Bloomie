// Add or edit a medication.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ask } from '@/components/ask';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Screen } from '@/components/screen';
import type { MedicationCategory } from '@/db/repositories/medications';
import { addDays, formatClock, formatDayMonth, formatTime, toLocalDate } from '@/domain/dates';
import {
  dosesAfterSwitch,
  SCHEDULE_LABELS,
  SLOT_GAP_MINUTES,
  type Schedule,
} from '@/domain/doses';
import { SwitchRow } from '@/features/meds/components/switch-row';
import { TimeDialog } from '@/features/meds/components/time-dialog';
import { useMedsStore } from '@/features/meds/meds-store';
import { useMeds, type MedicationWithDoses } from '@/features/meds/use-meds';

const CATEGORIES: [MedicationCategory, string][] = [
  ['hormonal', 'Hormonal'],
  ['metformin', 'Metformin'],
  ['supplement', 'Supplement'],
  ['other', 'Other'],
];
const SCHEDULES: Schedule[] = ['twice_daily', 'once_daily'];
const DEFAULT_MINUTE = 8 * 60;

export default function MedFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useMeds();
  const medication = id ? data?.active.find((m) => m.id === Number(id)) : undefined;

  if (!data || (id && !medication)) {
    return (
      <Screen title="Medication" above={<BackButton onPress={() => router.back()} />}>
        {data ? (
          <Text className="font-inter text-sm text-mauve">This medication is not available.</Text>
        ) : null}
      </Screen>
    );
  }

  return <Form key={id ?? 'new'} medication={medication} now={data.now} />;
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="gap-2">
      <Text className="font-inter-medium text-[13px] text-ink">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map(([option, text]) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              role="button"
              aria-selected={selected}
              onPress={() => onChange(option)}
              className={`min-h-[48px] justify-center rounded-full border px-4 ${
                selected ? 'border-primary bg-blush' : 'border-blush bg-background active:bg-surface'
              }`}>
              <Text
                className={`text-[13px] text-ink ${selected ? 'font-inter-bold' : 'font-inter'}`}>
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TimeButton({ label, minute, onPress }: { label: string; minute: number; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${label}: ${formatClock(minute)}`}
      onPress={onPress}
      className="min-h-[52px] flex-row items-center justify-between rounded-2xl bg-background px-4 active:bg-blush">
      <Text className="font-inter text-sm text-ink">{label}</Text>
      <Text className="font-inter-semibold text-base text-ink">{formatClock(minute)}</Text>
    </Pressable>
  );
}

function Form({ medication, now }: { medication?: MedicationWithDoses; now: number }) {
  const store = useMedsStore();
  const [name, setName] = useState(medication?.name ?? '');
  const [doseText, setDoseText] = useState(medication?.doseText ?? '');
  const [category, setCategory] = useState<MedicationCategory>(medication?.category ?? 'other');
  const [schedule, setSchedule] = useState<Schedule>(medication?.schedule ?? 'twice_daily');
  // The time as chosen. Twice daily uses its half-day position, so switching back restores it.
  const [minute, setMinute] = useState(medication?.dose1Minute ?? DEFAULT_MINUTE);
  const [autoShift, setAutoShift] = useState(medication?.autoShift ?? true);
  const [reminders, setReminders] = useState(medication?.remindersEnabled ?? true);
  const [priority, setPriority] = useState(medication?.isPriority ?? false);
  const [choosing, setChoosing] = useState<'first' | 'second' | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const once = schedule === 'once_daily';
  const dose1Minute = once ? minute : minute % SLOT_GAP_MINUTES;
  const switching = !!medication && medication.schedule !== schedule;
  const firstNew = switching
    ? dosesAfterSwitch(medication.doses, { schedule, dose1Minute }, now)[0]
    : undefined;

  function pick(picked: number) {
    setTimeError(null);
    if (once) setMinute(picked);
    else if (choosing === 'first' && picked >= SLOT_GAP_MINUTES) {
      setTimeError('Dose 1 must be an AM time. Your time was not changed.');
    } else if (choosing === 'second' && picked < SLOT_GAP_MINUTES) {
      setTimeError('Dose 2 must be a PM time. Your time was not changed.');
    } else setMinute(picked % SLOT_GAP_MINUTES);
  }

  async function perform(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
      router.back();
    } catch (error) {
      console.warn('Could not save the medication', error);
      setBusy(false);
      ask('Not saved', 'Your change could not be saved.', [
        { label: 'Retry', onPress: () => perform(work) },
      ]);
    }
  }

  function save() {
    if (!name.trim()) return;
    const input = {
      name,
      category,
      doseText,
      schedule,
      dose1Minute,
      autoShift,
      remindersEnabled: reminders,
    };
    perform(async () => {
      if (medication) {
        await store.save(medication.id, input);
        if (priority !== medication.isPriority) {
          await store.setPriority(priority ? medication.id : null);
        }
        return;
      }
      const added = await store.add(input);
      // The medication is saved by now, so a failure here must not lead to adding it again.
      if (priority) {
        await store.setPriority(added).catch((error: unknown) => console.warn(error));
      }
    });
  }

  function archive() {
    if (!medication) return;
    ask(`Archive ${medication.name}?`, 'Future doses are removed. Past history is kept.', [
      { label: 'Archive', onPress: () => perform(() => store.archive(medication.id)) },
    ]);
  }

  const today = toLocalDate(new Date(now));
  const dayText = (date: string) => {
    if (date === today) return 'today';
    return date === addDays(today, 1) ? 'tomorrow' : formatDayMonth(date);
  };

  return (
    <View className="flex-1 bg-background">
      <Screen
        title={medication ? 'Edit medication' : 'Add medication'}
        above={<BackButton onPress={() => router.back()} />}>
        <Input
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={60}
          placeholder="e.g. Metformin"
        />
        <Input
          label="Dose (optional)"
          value={doseText}
          onChangeText={setDoseText}
          maxLength={40}
          placeholder="e.g. 500 mg"
        />
        <Choices label="Type" options={CATEGORIES} value={category} onChange={setCategory} />
        <Choices
          label="Schedule"
          options={SCHEDULES.map((value) => [value, SCHEDULE_LABELS[value]])}
          value={schedule}
          onChange={(value) => {
            setSchedule(value);
            setTimeError(null);
          }}
        />

        <Card className="gap-2">
          <TimeButton
            label={once ? 'Time' : 'Dose 1 (AM)'}
            minute={dose1Minute}
            onPress={() => setChoosing('first')}
          />
          {once ? null : (
            <TimeButton
              label="Dose 2 (PM)"
              minute={dose1Minute + SLOT_GAP_MINUTES}
              onPress={() => setChoosing('second')}
            />
          )}
          {once ? null : (
            <Text className="font-inter text-xs text-mauve">
              The two doses are always 12 hours apart.
            </Text>
          )}
          {timeError ? (
            <Text accessibilityLiveRegion="polite" className="font-inter-medium text-[13px] text-crimson">
              {timeError}
            </Text>
          ) : null}
        </Card>

        {once ? null : (
          <SwitchRow
            label="Auto-shift next reminder +12 hrs from actual time taken"
            value={autoShift}
            onChange={setAutoShift}
          />
        )}
        <SwitchRow label="Reminders" value={reminders} onChange={setReminders} />
        <SwitchRow label="Show on Today" value={priority} onChange={setPriority} />

        {switching ? (
          <Card className="gap-1">
            <Text className="font-inter-semibold text-sm text-ink">
              {firstNew
                ? `First new dose: ${dayText(firstNew.date)} at ${formatTime(firstNew.baseDueAt)}`
                : 'First new dose: after tomorrow'}
            </Text>
            <Text className="font-inter text-xs text-mauve">
              Upcoming doses are replaced. Taken and past doses are kept.
            </Text>
          </Card>
        ) : null}

        <Button label="Save" onPress={save} disabled={busy || !name.trim()} />
        {medication ? (
          <Button label="Archive" variant="secondary" onPress={archive} disabled={busy} />
        ) : null}
      </Screen>

      {choosing ? (
        <TimeDialog
          minute={choosing === 'second' ? dose1Minute + SLOT_GAP_MINUTES : dose1Minute}
          onPick={pick}
          onClose={() => setChoosing(null)}
        />
      ) : null}
    </View>
  );
}
