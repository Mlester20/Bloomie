import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { formatDate } from '@/domain/dates';
import { useProfile } from '@/features/profile/profile-context';
import { DayForm } from '@/features/today/components/day-form';
import { MedicationCard } from '@/features/today/components/medication-card';
import { UnsavedBanner } from '@/features/today/components/unsaved-banner';
import { useDayLog } from '@/features/today/use-day-log';
import { useToday } from '@/features/today/use-today';
import colors from '@/theme/colors';

export default function TodayScreen() {
  const { profile } = useProfile();
  const today = useToday();
  const { state, controller } = useDayLog(today);
  const { data, symptoms, loadError } = state;
  const date = data?.date ?? today;

  return (
    <View className="flex-1 bg-background">
      <Screen
        title={`Hi, ${profile?.nickname ?? ''}!`}
        subtitle={formatDate(date)}
        action={
          <View className="flex-row items-center gap-2">
            {data ? (
              <View className="min-h-[36px] justify-center rounded-full bg-primary px-3">
                <Text className="font-inter-semibold text-xs text-ink">
                  {data.cycleDay === null ? 'Log your period' : `Cycle Day ${data.cycleDay}`}
                </Text>
              </View>
            ) : null}
            <Pressable
              role="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
              className="h-[48px] w-[48px] items-center justify-center rounded-full bg-surface active:bg-blush">
              <Settings size={22} color={colors.ink} />
            </Pressable>
          </View>
        }>
        <MedicationCard />

        {data ? (
          <DayForm
            key={data.date}
            data={data}
            symptoms={symptoms}
            isToday
            // While a new day loads, the old one stays visible but cannot be changed.
            disabled={data.date !== today}
            onEdit={(change) => controller.edit(date, change)}
          />
        ) : null}
      </Screen>

      <UnsavedBanner loadError={loadError} onReload={controller.refresh} />
    </View>
  );
}
