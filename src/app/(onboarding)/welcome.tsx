import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Flower } from '@/components/artwork';
import { Button } from '@/components/button';
import { Input } from '@/components/input';
import { OnboardingFrame } from '@/components/onboarding-frame';
import { useOnboardingDraft } from '@/features/profile/onboarding-draft';
import { nicknameError } from '@/features/profile/validation';

export default function WelcomeScreen() {
  const { nickname, setNickname } = useOnboardingDraft();
  // Errors appear only after the first try, so the screen opens clean.
  const [tried, setTried] = useState(false);

  function next() {
    setTried(true);
    if (!nicknameError(nickname)) router.push('/age');
  }

  return (
    <OnboardingFrame step={1} action={<Button label="Continue" onPress={next} />}>
      <View className="items-center gap-3 pt-16">
        <Flower />
        <Text className="font-inter text-sm text-mauve">Your cycle. Your pace.</Text>
      </View>
      <View className="pt-8">
        <Text accessibilityRole="header" className="font-inter-bold text-[30px] leading-[38px] text-ink">
          {'How should we\ncall you?'}
        </Text>
        <Text className="font-inter text-sm text-mauve">A name that feels like you.</Text>
      </View>
      <View className="pt-8">
        <Input
          label="Your nickname"
          placeholder="Enter your nickname"
          value={nickname}
          onChangeText={setNickname}
          error={tried ? nicknameError(nickname) : null}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="next"
          onSubmitEditing={next}
        />
      </View>
    </OnboardingFrame>
  );
}
