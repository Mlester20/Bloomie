// Temporary Milestone 1 route. Redirects away outside development.
import { Redirect } from 'expo-router';

import { CheckScreen } from '@/db/dev/check-screen';

export default function DbCheckRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <CheckScreen />;
}
