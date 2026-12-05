// Placeholder. The Today log arrives in Milestone 3.
import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { useProfile } from '@/features/profile/profile-context';
import colors from '@/theme/colors';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function TodayScreen() {
  const { profile } = useProfile();
  const today = new Date();

  return (
    <Screen
      title={`Hi, ${profile?.nickname ?? ''}!`}
      subtitle={`${MONTHS[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`}
      action={
        <Pressable
          role="button"
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          className="h-[48px] w-[48px] items-center justify-center rounded-full bg-surface active:bg-blush">
          <Settings size={22} color={colors.ink} />
        </Pressable>
      }>
      <Card>
        <Text className="font-inter text-sm text-mauve">Your daily log is coming soon.</Text>
      </Card>
    </Screen>
  );
}
