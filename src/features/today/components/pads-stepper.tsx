import { Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import colors from '@/theme/colors';

const PADS_MAX = 50;

type Props = { label: string; value: number; onStep: (step: 1 | -1) => void };

function StepButton({
  label,
  Icon,
  disabled,
  onPress,
}: {
  label: string;
  Icon: LucideIcon;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className="h-[48px] w-[48px] items-center justify-center rounded-full active:bg-blush"
      style={{ opacity: disabled ? 0.35 : 1 }}>
      <Icon size={18} color={colors.ink} />
    </Pressable>
  );
}

export function PadsStepper({ label, value, onStep }: Props) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="font-inter text-sm text-mauve">{label}</Text>
      <View className="flex-row items-center rounded-full bg-surface">
        <StepButton label="One pad less" Icon={Minus} disabled={value <= 0} onPress={() => onStep(-1)} />
        <Text
          accessibilityLabel={`${value} pads used`}
          className="min-w-[28px] text-center font-inter-semibold text-base text-ink">
          {value}
        </Text>
        <StepButton
          label="One pad more"
          Icon={Plus}
          disabled={value >= PADS_MAX}
          onPress={() => onStep(1)}
        />
      </View>
    </View>
  );
}
