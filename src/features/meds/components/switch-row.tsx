import { Switch, Text, View } from 'react-native';

import colors from '@/theme/colors';

type Props = { label: string; value: boolean; onChange: (value: boolean) => void };

export function SwitchRow({ label, value, onChange }: Props) {
  return (
    <View className="min-h-[48px] flex-row items-center justify-between gap-3">
      <Text className="flex-1 font-inter-medium text-[13px] text-ink">{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.blush, true: colors.primary }}
        thumbColor={colors.background}
      />
    </View>
  );
}
