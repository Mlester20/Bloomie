// The "is this a new period?" override. The mockup has no control for it.
import { Pressable, Text, View } from 'react-native';

import type { NewPeriodState } from '@/domain/cycle';

type Override = 0 | 1 | null;

const LINES: Record<NewPeriodState, { text: string; action: string; override: Override }> = {
  'marked-new': { text: 'You marked a new period.', action: 'Undo', override: null },
  'marked-not-new-in-period': {
    text: 'Not a new period: part of your current period.',
    action: 'Undo',
    override: null,
  },
  'marked-not-new-outside': {
    text: 'Not a new period: logged, but not added to period length.',
    action: 'Undo',
    override: null,
  },
  started: { text: 'New period started.', action: 'Not a new period?', override: 0 },
  'in-period': { text: 'Part of your current period.', action: 'Start a new one?', override: 1 },
  'outside-period': {
    text: 'Logged, but not added to period length.',
    action: 'Start a new one?',
    override: 1,
  },
  'spotting-in-period': {
    text: 'Spotting within your current period.',
    action: 'Start a new one?',
    override: 1,
  },
  spotting: { text: "Spotting doesn't start a period.", action: 'Start one?', override: 1 },
};

type Props = {
  state: NewPeriodState;
  isToday: boolean;
  onChange: (override: Override) => void;
};

export function NewPeriodLine({ state, isToday, onChange }: Props) {
  const { action, override } = LINES[state];
  // On a past day the period in question may not be the current one.
  const text = isToday
    ? LINES[state].text
    : LINES[state].text.replace('your current period', 'this period');

  return (
    <View className="flex-row flex-wrap items-center gap-x-2">
      <Text className="font-inter text-[13px] text-mauve">{text}</Text>
      <Pressable role="button" onPress={() => onChange(override)} className="min-h-[48px] justify-center">
        <Text className="font-inter-semibold text-[13px] text-crimson underline">{action}</Text>
      </Pressable>
    </View>
  );
}
