// The only code that talks to expo-notifications. Local notifications only: nothing here asks for
// a push token or contacts a server. The web variant (notifications.web.ts) does nothing.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Linking } from 'react-native';

import type { Reminder } from '@/domain/reminders';

const CHANNEL = 'dose-reminders';
const TEST_PREFIX = 'test-';

// Neutral on purpose: it can be read on the lock screen. No medication names.
const BODY: Record<Reminder['kind'], string> = {
  dose: 'You have a scheduled reminder.',
  reopen: 'Open Bloomi to keep your reminders going.',
};

// Also shows reminders that arrive while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Android needs the channel before it will show anything or ask for permission. */
async function prepareChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Dose reminders',
    importance: AndroidImportance.HIGH,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}

function scheduleAt(id: string, at: number, body: string) {
  return Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title: 'Bloomi', body, data: { at } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
}

/**
 * Makes the pending reminders match the plan. Each one is set again even if listed already: after a
 * force stop Android has dropped the alarms, while the library still lists them.
 */
export async function replaceReminders(reminders: Reminder[]): Promise<void> {
  await prepareChannel();
  const wanted = new Set(reminders.map((reminder) => reminder.id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!wanted.has(identifier) && !identifier.startsWith(TEST_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  for (const reminder of reminders) {
    // One that came due while this was running would be dropped by Android anyway.
    if (reminder.at > Date.now()) await scheduleAt(reminder.id, reminder.at, BODY[reminder.kind]);
  }
}

/** For "Delete all data": nothing stays scheduled or on screen. */
export async function clearReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

export function dismissDelivered(): Promise<void> {
  return Notifications.dismissAllNotificationsAsync();
}

export type ReminderAccess = {
  /** Android will show the reminders. */
  allowed: boolean;
  /** Android will deliver them on time ("Alarms & reminders", Android 12 and newer). */
  exact: boolean;
};

export async function getReminderAccess(): Promise<ReminderAccess> {
  await prepareChannel();
  const [permission, channel, exact] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getNotificationChannelAsync(CHANNEL),
    Notifications.getExactAlarmPermissionsAsync(),
  ]);
  const channelOff = channel?.importance === AndroidImportance.NONE;
  return { allowed: permission.granted && !channelOff, exact: exact.granted };
}

/** Shows Android's question where there is one (Android 13 and newer). */
export async function askToNotify(): Promise<void> {
  await prepareChannel();
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    await Notifications.requestPermissionsAsync();
  }
}

export function openNotificationSettings(): Promise<void> {
  return Linking.openSettings();
}

export async function allowExactAlarms(): Promise<void> {
  await Notifications.requestExactAlarmPermissionsAsync();
}

/** Calls `onTap` when a reminder is tapped while Bloomi is running. */
export function onReminderTapped(onTap: () => void): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener(onTap);
  return () => subscription.remove();
}

// For the development build's test tools.

export async function sendTestReminder(seconds: number): Promise<void> {
  await prepareChannel();
  const at = Date.now() + seconds * 1000;
  await scheduleAt(`${TEST_PREFIX}${at}`, at, 'Test reminder.');
}

export async function listScheduled(): Promise<{ id: string; at: number }[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all
    .map((request) => ({ id: request.identifier, at: Number(request.content.data?.at) }))
    .sort((a, b) => a.at - b.at);
}
