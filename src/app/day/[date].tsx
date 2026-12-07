// Editing one day, opened from the calendar. Future dates cannot be edited.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/back-button';
import { Screen } from '@/components/screen';
import { formatDate, isValidLocalDate } from '@/domain/dates';
import { DayForm } from '@/features/today/components/day-form';
import { UnsavedBanner } from '@/features/today/components/unsaved-banner';
import { useDayLog } from '@/features/today/use-day-log';
import { useToday } from '@/features/today/use-today';

export default function EditDayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const today = useToday();

  if (!isValidLocalDate(date) || date > today) return <Redirect href="/calendar" />;

  // The key gives each date its own loader, so a save cannot cross over to another one.
  return <Editor key={date} date={date} isToday={date === today} />;
}

function Editor({ date, isToday }: { date: string; isToday: boolean }) {
  const insets = useSafeAreaInsets();
  const { state, controller } = useDayLog(date);
  const { data, symptoms, loadError } = state;
  const cycle = data?.cycleDay ? ` • Cycle Day ${data.cycleDay}` : '';

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <Screen
        title="Edit day"
        subtitle={`${formatDate(date)}${cycle}`}
        above={<BackButton onPress={() => router.back()} />}>
        {data ? (
          <DayForm
            data={data}
            symptoms={symptoms}
            isToday={isToday}
            onEdit={(change) => controller.edit(date, change)}
          />
        ) : null}
      </Screen>

      <UnsavedBanner loadError={loadError} onReload={controller.refresh} />
    </View>
  );
}
