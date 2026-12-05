import { Text, TextInput, View, type TextInputProps } from 'react-native';

import colors from '@/theme/colors';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
};

export function Input({ label, error, ...props }: Props) {
  return (
    <View className="gap-2">
      <Text className="font-inter-medium text-[13px] text-ink">{label}</Text>
      {/* No line-height class here: Android would clip or misalign the text. */}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.mauve}
        selectionColor={colors.primary}
        className={`h-[60px] rounded-[18px] border bg-background px-5 font-inter text-[16px] text-ink ${
          error ? 'border-crimson' : 'border-blush'
        }`}
        {...props}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" className="font-inter-medium text-[13px] text-crimson">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
