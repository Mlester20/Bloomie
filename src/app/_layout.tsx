import '../global.css';

import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DatabaseProvider } from '@/db/provider';
import { ProfileProvider, useProfile } from '@/features/profile/profile-context';
import { DaySaverProvider } from '@/features/today/day-saver-context';
import { useReminderSync } from '@/services/use-reminder-sync';
import colors from '@/theme/colors';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontError) SplashScreen.hideAsync();
  }, [fontError]);

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <DatabaseProvider>
        <ProfileProvider>
          <DaySaverProvider>
            <RootNavigator />
          </DaySaverProvider>
        </ProfileProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}

// Rendered only once the database is open and the profile is known, so the splash screen
// stays up until the right first screen can be drawn.
function RootNavigator() {
  const { profile } = useProfile();
  useReminderSync(profile !== null);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={profile !== null} redirectTo="/welcome">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="day/[date]" />
        <Stack.Screen name="med-form" />
      </Stack.Protected>
      <Stack.Protected guard={profile === null} redirectTo="/">
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
    </Stack>
  );
}
