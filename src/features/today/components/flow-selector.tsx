import { Droplet, DropletOff } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import colors from '@/theme/colors';

// The position is the stored value: 0 None to 4 Heavy.
const OPTIONS = ['None', 'Spotting', 'Light', 'Medium', 'Heavy'];

type Props = { value: number | null; onPress: (value: number) => void };

export function FlowSelector({ value, onPress }: Props) {
  return (
    <View className="flex-row gap-2">
      {OPTIONS.map((label, option) => {
        const selected = value === option;
        const Icon = option === 0 ? DropletOff : Droplet;
        const color = selected || option === 4 ? colors.crimson : colors.mauve;
        return (
          <Pressable
            key={label}
            role="button"
            accessibilityLabel={`Flow: ${label}`}
            aria-selected={selected}
            onPress={() => onPress(option)}
            className={`min-h-[60px] flex-1 items-center justify-center gap-1 rounded-2xl border ${
              selected ? 'border-primary bg-blush' : 'border-surface bg-surface'
            }`}>
            <Icon size={18} color={color} fill={selected && option > 0 ? color : 'none'} />
            <Text
              numberOfLines={1}
              className={`text-[11px] ${selected ? 'font-inter-bold text-ink' : 'font-inter text-mauve'}`}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
