import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import colors from '@/theme/colors';

type Variant = 'primary' | 'secondary' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** Shown before the label. */
  Icon?: LucideIcon;
};

// Ink on pink for contrast; white only on the darker crimson.
const CONTAINER: Record<Variant, string> = {
  primary: 'bg-primary active:bg-blush',
  secondary: 'border border-blush bg-background active:bg-surface',
  danger: 'bg-crimson active:opacity-80',
};

const LABEL: Record<Variant, string> = {
  primary: 'text-ink',
  secondary: 'text-ink',
  danger: 'text-background',
};

export function Button({ label, onPress, variant = 'primary', disabled = false, Icon }: Props) {
  return (
    <Pressable
      role="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[58px] flex-row items-center justify-center gap-2 rounded-full px-6 ${CONTAINER[variant]}`}
      style={{ opacity: disabled ? 0.6 : 1 }}>
      {Icon ? <Icon size={18} color={variant === 'danger' ? colors.background : colors.ink} /> : null}
      <Text className={`font-inter-semibold text-base ${LABEL[variant]}`}>{label}</Text>
    </Pressable>
  );
}
