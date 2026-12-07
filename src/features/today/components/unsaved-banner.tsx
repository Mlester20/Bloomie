// Sits outside the scroll view, so it is visible wherever the user has scrolled.
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { formatDate } from '@/domain/dates';

import { useDaySaver, useUnsavedDates } from '../day-saver-context';

type Props = {
  /** Set when the screen's own data could not be read. */
  loadError: string | null;
  onReload: () => void;
};

export function UnsavedBanner({ loadError, onReload }: Props) {
  const saver = useDaySaver();
  const unsaved = useUnsavedDates();
  if (unsaved.length === 0 && !loadError) return null;

  return (
    <View className="px-4 pb-3">
      <Card className="gap-2 border border-crimson">
        <Text accessibilityRole="alert" className="font-inter-semibold text-sm text-crimson">
          {unsaved.length > 0
            ? `Not saved: your changes for ${unsaved.map(formatDate).join(' and ')}.`
            : 'Bloomi could not load this. Nothing has been deleted.'}
        </Text>
        <Button
          label="Retry"
          variant="secondary"
          onPress={() => {
            if (unsaved.length > 0) saver.retry();
            if (loadError) onReload();
          }}
        />
      </Card>
    </View>
  );
}
