import { ChevronLeft } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import colors from '@/theme/colors';

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      className="min-h-[48px] min-w-[48px] flex-row items-center gap-1 self-start active:opacity-60">
      <ChevronLeft size={20} color={colors.ink} />
      <Text className="font-inter text-sm text-mauve">Back</Text>
    </Pressable>
  );
}
