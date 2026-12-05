import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';

type Props = {
  title: string;
  message: string;
  detail: string;
  onRetry: () => void;
};

export function ErrorScreen({ title, message, detail, onRetry }: Props) {
  // An error can happen before the first screen, while the splash screen is still up.
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <View className="flex-1 justify-center gap-4 bg-background p-6">
      <Text className="font-inter-bold text-xl text-ink">{title}</Text>
      <Text className="font-inter text-base text-ink">{message}</Text>
      <Text className="font-inter text-sm text-mauve">{detail}</Text>
      <Button label="Try again" onPress={onRetry} />
    </View>
  );
}
