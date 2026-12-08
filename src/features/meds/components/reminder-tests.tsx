// Tools for checking reminders on the phone without waiting hours. Development build only.
import { useState } from 'react';
import { Text } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { formatDayMonth, formatTime, toLocalDate } from '@/domain/dates';
import { getReminderAccess, listScheduled, sendTestReminder } from '@/services/notifications';

function line({ id, at }: { id: string; at: number }): string {
  const when = `${formatDayMonth(toLocalDate(new Date(at)))}, ${formatTime(at)}`;
  if (id === 'reopen') return `${when} (reopen prompt)`;
  return id.startsWith('test-') ? `${when} (test)` : when;
}

export function ReminderTests() {
  const [status, setStatus] = useState<string | null>(null);
  const [list, setList] = useState<{ id: string; at: number }[] | null>(null);

  function run(work: () => Promise<void>) {
    work().catch((error: unknown) => setStatus(String(error)));
  }

  const send = () =>
    run(async () => {
      await sendTestReminder(60);
      setStatus('A test reminder arrives in 1 minute.');
    });

  const show = () =>
    run(async () => {
      const access = await getReminderAccess();
      setStatus(
        `Notifications: ${access.allowed ? 'allowed' : 'off'}. Exact alarms: ${
          access.exact ? 'allowed' : 'not allowed'
        }.`,
      );
      setList(await listScheduled());
    });

  return (
    <Card className="gap-3">
      <Text className="font-inter-semibold text-base text-ink">Reminder tests</Text>
      <Button label="Send a reminder in 1 minute" variant="secondary" onPress={send} />
      <Button label="Show scheduled reminders" variant="secondary" onPress={show} />
      {status ? <Text className="font-inter text-[13px] text-ink">{status}</Text> : null}
      {list ? (
        <>
          <Text className="font-inter-medium text-[13px] text-ink">{list.length} scheduled</Text>
          {list.slice(0, 12).map((item) => (
            <Text key={item.id} className="font-inter text-[13px] text-mauve">
              {line(item)}
            </Text>
          ))}
          {list.length > 12 ? (
            <Text className="font-inter text-xs text-mauve">…and {list.length - 12} more</Text>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
