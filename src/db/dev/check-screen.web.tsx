// Web has no database, so there is nothing to check here.
import { Link } from 'expo-router';
import { Text, View } from 'react-native';

export function CheckScreen() {
  return (
    <View className="flex-1 gap-3 bg-background p-4">
      <Link href="/" className="min-h-[48px] py-3 font-inter-medium text-base text-ink">
        ‹ Back
      </Link>
      <Text className="font-inter-bold text-2xl text-ink">Database checks</Text>
      <Text className="font-inter text-base text-ink">Android only. Open Bloomi in Expo Go.</Text>
    </View>
  );
}
