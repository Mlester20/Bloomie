// Keeps reminders right from the root of the app: at launch, on return to the app, and after
// "Delete all data". Changes to medications and doses reconcile from the medication store.
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useDatabase } from '@/db/provider';

import { onReminderTapped } from './notifications';
import { clearAllReminders, reconcileReminders } from './reconcile';

export function useReminderSync(hasProfile: boolean): void {
  const db = useDatabase();

  useEffect(() => {
    if (!hasProfile) {
      clearAllReminders();
      return;
    }
    reconcileReminders(db);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') reconcileReminders(db);
    });
    const stopListening = onReminderTapped(() => router.navigate('/'));
    return () => {
      subscription.remove();
      stopListening();
    };
  }, [db, hasProfile]);
}
