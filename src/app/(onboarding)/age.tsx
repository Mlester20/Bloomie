import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { AgePicker } from '@/components/age-picker';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { OnboardingFrame } from '@/components/onboarding-frame';
import { useOnboardingDraft } from '@/features/profile/onboarding-draft';
import { useProfile } from '@/features/profile/profile-context';
import { nicknameError } from '@/features/profile/validation';

export default function AgeScreen() {
  const { nickname, age, setAge } = useOnboardingDraft();
  const { save } = useProfile();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A ref, so that a fast double tap cannot save twice.
  const started = useRef(false);

  // Opened directly, without a name.
  if (nicknameError(nickname)) return <Redirect href="/welcome" />;

  async function getStarted() {
    if (started.current) return;
    started.current = true;
    setSaving(true);
    setError(null);
    try {
      // Saving the profile opens the app; no navigation needed here.
      await save(nickname, age);
    } catch (reason) {
      console.error('Could not save the profile', reason);
      setError('Could not save. Please try again.');
      started.current = false;
      setSaving(false);
    }
  }

  return (
    <OnboardingFrame
      step={2}
      action={<Button label="Get Started" onPress={getStarted} disabled={saving} />}>
      <View className="pt-2">
        <BackButton onPress={() => router.back()} />
      </View>
      <View className="pt-8">
        <Text accessibilityRole="header" className="font-inter-bold text-[30px] leading-[38px] text-ink">
          How old are you?
        </Text>
        <Text className="font-inter text-sm text-mauve">Shown on your doctor report.</Text>
      </View>
      <View className="pt-6">
        <AgePicker value={age} onChange={setAge} />
        <Text className="pt-2 text-center font-inter text-xs text-mauve">
          Your health, at every age.
        </Text>
        {error ? (
          <Text accessibilityLiveRegion="polite" className="pt-3 text-center font-inter-medium text-sm text-crimson">
            {error}
          </Text>
        ) : null}
      </View>
    </OnboardingFrame>
  );
}
