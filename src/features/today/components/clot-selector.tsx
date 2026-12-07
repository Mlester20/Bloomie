import { Pressable, Text, View } from 'react-native';

// The position is the stored value: 0 None, 1 Small / Few, 2 Many / Large.
const OPTIONS = ['None', 'Small / Few', 'Many / Large'];

type Props = { value: number | null; onPress: (value: number) => void };

export function ClotSelector({ value, onPress }: Props) {
  return (
    <View className="flex-row gap-2">
      {OPTIONS.map((label, option) => {
        const selected = value === option;
        return (
          <Pressable
            key={label}
            role="button"
            accessibilityLabel={`Blood clots: ${label}`}
            aria-selected={selected}
            onPress={() => onPress(option)}
            className={`min-h-[52px] flex-1 items-center justify-center rounded-2xl px-1 ${
              selected ? 'bg-crimson' : 'bg-surface active:bg-blush'
            }`}>
            <Text
              className={`text-center text-xs ${
                selected ? 'font-inter-bold text-background' : 'font-inter text-mauve'
              }`}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
