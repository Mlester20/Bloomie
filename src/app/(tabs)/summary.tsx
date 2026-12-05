// Placeholder. The real screen arrives in a later milestone.
import { Text } from 'react-native';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';

export default function SummaryScreen() {
  return (
    <Screen title="Cycle Summary">
      <Card>
        <Text className="font-inter text-sm text-mauve">Your summary is coming soon.</Text>
      </Card>
    </Screen>
  );
}
