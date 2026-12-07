// A scrolling screen with a title row, used by the tabs and Settings.
import { type PropsWithChildren, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Shown at the right of the title. */
  action?: ReactNode;
  /** Shown above the title. */
  above?: ReactNode;
}>;

export function Screen({ title, subtitle, action, above, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-background"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}>
      <View className="w-full max-w-md gap-4 self-center px-6 pt-4">
        {above}
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text accessibilityRole="header" numberOfLines={2} className="font-inter-bold text-2xl text-ink">
              {title}
            </Text>
            {subtitle ? <Text className="font-inter text-[13px] text-mauve">{subtitle}</Text> : null}
          </View>
          {action}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}
