// Layout shared by the two onboarding screens: logo, progress, content, button and footer.
import { LinearGradient } from 'expo-linear-gradient';
import { Lock } from 'lucide-react-native';
import { type PropsWithChildren, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/artwork';
import colors from '@/theme/colors';

const STEPS = [1, 2];

type Props = PropsWithChildren<{
  step: 1 | 2;
  action: ReactNode;
}>;

export function OnboardingFrame({ step, action, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-background">
      <LinearGradient
        colors={[colors.surface, colors.background]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 360 }}
      />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View className="w-full max-w-md flex-1 self-center px-7" style={{ paddingTop: insets.top }}>
          <View className="flex-row items-center justify-between pt-6">
            <Logo />
            <Text className="font-inter text-xs text-mauve">{step} of 2</Text>
          </View>
          <View
            accessible
            accessibilityLabel={`Step ${step} of 2`}
            className="mt-6 flex-row gap-1.5">
            {STEPS.map((item) => (
              <View
                key={item}
                className={`h-[3px] flex-1 rounded-full ${item <= step ? 'bg-primary' : 'bg-blush'}`}
              />
            ))}
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1 }}>
            {children}
          </ScrollView>

          <View className="gap-4 pt-3" style={{ paddingBottom: insets.bottom + 16 }}>
            {action}
            <View className="flex-row items-center justify-center gap-2">
              <Lock size={13} color={colors.mauve} />
              <Text className="font-inter text-xs text-mauve">Only on your device. Always yours.</Text>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
