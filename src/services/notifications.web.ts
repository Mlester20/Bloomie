// Web is a layout preview only: there are no reminders.
import type { Reminder } from '@/domain/reminders';

import type { ReminderAccess } from './notifications';

export type { ReminderAccess };

export const replaceReminders = async (_reminders: Reminder[]) => {};
export const clearReminders = async () => {};
export const dismissDelivered = async () => {};
export const getReminderAccess = async (): Promise<ReminderAccess> => ({
  allowed: true,
  exact: true,
});
export const askToNotify = async () => {};
export const openNotificationSettings = async () => {};
export const allowExactAlarms = async () => {};
export const onReminderTapped = (_onTap: () => void) => () => {};
export const sendTestReminder = async (_seconds: number) => {};
export const listScheduled = async (): Promise<{ id: string; at: number }[]> => [];
