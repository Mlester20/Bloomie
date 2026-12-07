import { type PropsWithChildren, type ReactNode } from 'react';
import { Text, View } from 'react-native';

type Props = PropsWithChildren<{ title: string; aside?: ReactNode }>;

export function Section({ title, aside, children }: Props) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="font-inter-semibold text-[15px] text-ink">
          {title}
        </Text>
        {aside}
      </View>
      {children}
    </View>
  );
}
