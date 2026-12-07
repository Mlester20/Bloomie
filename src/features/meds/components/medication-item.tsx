// A medication on the Meds screen: expanded, or collapsed with its reminders switch.
import { Pill } from 'lucide-react-native';
import { Pressable, Switch, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { formatClock, formatTime } from '@/domain/dates';
import {
  activeDose,
  doseName,
  dosesForToday,
  SCHEDULE_LABELS,
  scheduleSummary,
  SLOT_GAP_MINUTES,
  STATUS_LABELS,
  type StatusDose,
} from '@/domain/doses';
import colors from '@/theme/colors';

import type { MedicationWithDoses } from '../use-meds';
import { DoseChip } from './dose-chip';
import { SwitchRow } from './switch-row';

type Props = {
  medication: MedicationWithDoses;
  now: number;
  today: string;
  expanded: boolean;
  onExpand: () => void;
  onEdit: () => void;
  onAutoShift: (value: boolean) => void;
  onReminders: (value: boolean) => void;
  onPriority: (value: boolean) => void;
  /** An untaken dose was tapped: enter the time it was taken. */
  onEnterTime: (dose: StatusDose) => void;
  onUndo: (dose: StatusDose) => void;
};

function TimeRow({ label, minute }: { label: string; minute: number }) {
  return (
    <View className="min-h-[44px] flex-row items-center justify-between px-3">
      <Text className="font-inter text-[13px] text-ink">{label}</Text>
      <Text className="font-inter-semibold text-sm text-ink">{formatClock(minute)}</Text>
    </View>
  );
}

export function MedicationItem(props: Props) {
  const { medication, now, today, onExpand, onReminders } = props;

  if (!props.expanded) {
    return (
      <Card className="flex-row items-center gap-3">
        <Pressable
          role="button"
          accessibilityHint="Shows details"
          onPress={onExpand}
          className="min-h-[48px] flex-1 justify-center active:opacity-70">
          <Text className="font-inter-semibold text-[15px] text-ink">{medication.name}</Text>
          <Text className="font-inter text-xs text-mauve">{scheduleSummary(medication)}</Text>
        </Pressable>
        <Switch
          accessibilityLabel={`Reminders for ${medication.name}`}
          value={medication.remindersEnabled}
          onValueChange={onReminders}
          trackColor={{ false: colors.blush, true: colors.primary }}
          thumbColor={colors.background}
        />
      </Card>
    );
  }

  const once = medication.schedule === 'once_daily';
  const shown = dosesForToday(medication.doses, now);
  const next = activeDose(medication.doses);

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-2">
          <Pill size={18} color={colors.crimson} />
          <View className="flex-1">
            <Text accessibilityRole="header" className="font-inter-semibold text-base text-ink">
              {medication.name}
            </Text>
            {medication.doseText ? (
              <Text className="font-inter text-xs text-mauve">{medication.doseText}</Text>
            ) : null}
          </View>
        </View>
        <View className="rounded-full bg-background px-3 py-1">
          <Text className="font-inter text-xs text-mauve">
            {SCHEDULE_LABELS[medication.schedule]}
          </Text>
        </View>
      </View>

      <View className="rounded-2xl bg-background">
        <TimeRow label={once ? 'Daily:' : 'Dose 1 (AM):'} minute={medication.dose1Minute} />
        {once ? null : (
          <>
            <View className="mx-3 h-[1px] bg-blush" />
            <TimeRow label="Dose 2 (PM):" minute={medication.dose1Minute + SLOT_GAP_MINUTES} />
          </>
        )}
      </View>

      {once ? null : (
        <SwitchRow
          label="Auto-shift next reminder +12 hrs from actual time taken"
          value={medication.autoShift}
          onChange={props.onAutoShift}
        />
      )}
      <SwitchRow label="Reminders" value={medication.remindersEnabled} onChange={onReminders} />
      <SwitchRow label="Show on Today" value={medication.isPriority} onChange={props.onPriority} />

      <View className="h-[1px] bg-blush" />
      <Text className="font-inter-semibold text-[13px] text-ink">{"Today's dose status"}</Text>
      {shown.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {shown.map((dose) => (
            <DoseChip
              key={dose.id}
              status={dose.status}
              label={`${doseName(dose, today)} ${STATUS_LABELS[dose.status]} • ${formatTime(
                dose.takenAt ?? dose.dueAt,
              )}`}
              hint={dose.takenAt === null ? 'Enter the time taken' : 'Undo'}
              onPress={() => (dose.takenAt === null ? props.onEnterTime(dose) : props.onUndo(dose))}
            />
          ))}
        </View>
      ) : (
        <Text className="font-inter text-[13px] text-mauve">
          {next
            ? `No doses today. Next: ${doseName(next, today)} at ${formatTime(next.dueAt)}`
            : 'No doses today.'}
        </Text>
      )}
      {shown.length > 0 ? (
        <Text className="font-inter text-xs text-mauve">
          Tap a status to enter the time taken, or to undo.
        </Text>
      ) : null}
      <Button label="Edit" variant="secondary" onPress={props.onEdit} />
    </Card>
  );
}
