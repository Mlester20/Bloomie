import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, ChartNoAxesColumn, House, Pill, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import colors from '@/theme/colors';

const TABS: { name: string; title: string; Icon: LucideIcon }[] = [
  { name: 'index', title: 'Today', Icon: House },
  { name: 'calendar', title: 'Calendar', Icon: CalendarDays },
  { name: 'meds', title: 'Meds', Icon: Pill },
  { name: 'summary', title: 'Summary', Icon: ChartNoAxesColumn },
];

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.crimson,
        tabBarInactiveTintColor: colors.mauve,
        tabBarStyle: {
          height: 68 + insets.bottom,
          paddingTop: 6,
          backgroundColor: colors.background,
          borderTopColor: colors.blush,
        },
        tabBarIconStyle: { width: 52, height: 30 },
      }}>
      {TABS.map(({ name, title, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            // The active tab has a tinted pill and a bold label, not only a color change.
            tabBarIcon: ({ focused, color }) => (
              <View
                className={`h-[30px] w-[52px] items-center justify-center rounded-full ${
                  focused ? 'bg-surface' : 'bg-background'
                }`}>
                <Icon size={21} color={String(color)} />
              </View>
            ),
            tabBarLabel: ({ focused, color }) => (
              <Text
                numberOfLines={1}
                className={`pt-1 text-[11px] ${focused ? 'font-inter-bold' : 'font-inter'}`}
                style={{ color }}>
                {title}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
