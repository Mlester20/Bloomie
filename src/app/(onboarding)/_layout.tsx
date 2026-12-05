import { Stack } from 'expo-router';

import { OnboardingDraftProvider } from '@/features/profile/onboarding-draft';

export const unstable_settings = { anchor: 'welcome' };

export default function OnboardingLayout() {
  return (
    <OnboardingDraftProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="age" />
      </Stack>
    </OnboardingDraftProvider>
  );
}
