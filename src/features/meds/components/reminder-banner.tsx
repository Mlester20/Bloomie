// Says when Android will not show reminders, or will not show them on time.
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useRefreshOnReturn } from '@/features/today/use-today';
import {
  allowExactAlarms,
  getReminderAccess,
  openNotificationSettings,
  type ReminderAccess,
} from '@/services/notifications';

export function ReminderBanner() {
  const [access, setAccess] = useState<ReminderAccess | null>(null);

  const check = useCallback(() => {
    getReminderAccess().then(setAccess, (error: unknown) =>
      console.warn('Could not check reminder access', error),
    );
  }, []);
  // Also after returning from the phone's settings.
  useRefreshOnReturn(check);

  if (!access || (access.allowed && access.exact)) return null;

  const text = access.allowed
    ? 'Reminders may arrive late. Allow "Alarms & reminders" for Bloomi.'
    : "Reminders are off for Bloomi in your phone's settings. Doses are still tracked.";
  const action = access.allowed ? 'Allow' : 'Open settings';

  function fix() {
    const open = access?.allowed ? allowExactAlarms : openNotificationSettings;
    open().then(check, (error: unknown) => console.warn('Could not open settings', error));
  }

  return (
    <View className="gap-1 rounded-2xl border border-crimson bg-background p-3">
      <Text accessibilityLiveRegion="polite" className="font-inter text-[13px] text-ink">
        {text}
      </Text>
      <Pressable role="button" onPress={fix} className="min-h-[48px] justify-center">
        <Text className="font-inter-semibold text-sm text-crimson">{action}</Text>
      </Pressable>
    </View>
  );
}
