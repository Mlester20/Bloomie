// Empty state only. Medications arrive in Milestone 5.
import { router } from 'expo-router';
import { Pill, Plus } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import colors from '@/theme/colors';

export function MedicationCard() {
  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Pill size={18} color={colors.crimson} />
          <Text accessibilityRole="header" className="font-inter-semibold text-[15px] text-ink">
            Medication
          </Text>
        </View>
        <Text className="font-inter text-xs text-mauve">Every 12 hours</Text>
      </View>
      <Text className="font-inter text-sm text-mauve">No medications yet.</Text>
      <Button label="Add Med" Icon={Plus} onPress={() => router.navigate('/meds')} />
    </Card>
  );
}
