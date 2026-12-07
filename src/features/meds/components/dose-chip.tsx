// One dose's status. Icon and words, never colour alone.
import { Check, Clock, Minus } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import type { DoseStatus } from '@/domain/doses';
import colors from '@/theme/colors';

type Props = {
  label: string;
  status: DoseStatus;
  /** Without it the chip only shows. */
  onPress?: () => void;
  hint?: string;
};

const LOOK: Record<DoseStatus, { box: string; Icon: typeof Check; color: string }> = {
  taken: { box: 'border-sage bg-background', Icon: Check, color: colors.sage },
  pending: { box: 'border-blush bg-blush', Icon: Clock, color: colors.crimson },
  upcoming: { box: 'border-blush bg-background', Icon: Clock, color: colors.mauve },
  'not-logged': { box: 'border-blush bg-background', Icon: Minus, color: colors.mauve },
};

export function DoseChip({ label, status, onPress, hint }: Props) {
  const { box, Icon, color } = LOOK[status];
  return (
    <Pressable
      role={onPress ? 'button' : undefined}
      accessibilityHint={hint}
      disabled={!onPress}
      onPress={onPress}
      className={`flex-row items-center gap-1.5 rounded-full border px-3 active:opacity-70 ${box} ${
        onPress ? 'min-h-[48px]' : 'min-h-[32px]'
      }`}>
      <Icon size={14} color={color} />
      <Text className="font-inter-medium text-[13px] text-ink">{label}</Text>
    </Pressable>
  );
}
