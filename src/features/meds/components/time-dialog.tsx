// The Android clock dialog. It opens when mounted, so render it only while choosing.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';

import colors from '@/theme/colors';

type Props = {
  /** Minutes after midnight shown at first. */
  minute: number;
  onPick: (minute: number) => void;
  onClose: () => void;
};

export function TimeDialog({ minute, onPick, onClose }: Props) {
  const [value] = useState(() => {
    const date = new Date();
    date.setHours(0, minute, 0, 0);
    return date;
  });

  return (
    <DateTimePicker
      value={value}
      mode="time"
      presentation="dialog"
      is24Hour={false}
      accentColor={colors.primary}
      onValueChange={(_event, picked) => {
        onClose();
        onPick(picked.getHours() * 60 + picked.getMinutes());
      }}
      onDismiss={onClose}
    />
  );
}
