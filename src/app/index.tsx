// Temporary Milestone 0 screen for checking design tokens. Replaced in Milestone 2.
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Class names are written out in full so Tailwind can find them.
const SWATCHES = [
  { name: 'primary', hex: '#E16F8B', className: 'bg-primary' },
  { name: 'surface', hex: '#FDF2F5', className: 'bg-surface' },
  { name: 'blush', hex: '#FADCE4', className: 'bg-blush' },
  { name: 'background', hex: '#FFFDFD', className: 'bg-background' },
  { name: 'crimson', hex: '#C93B5B', className: 'bg-crimson' },
  { name: 'sage', hex: '#52A675', className: 'bg-sage' },
  { name: 'ink', hex: '#2B2326', className: 'bg-ink' },
  { name: 'mauve', hex: '#7A6A70', className: 'bg-mauve' },
];

const WEIGHTS = [
  { label: 'Inter 400 Regular', className: 'font-inter' },
  { label: 'Inter 500 Medium', className: 'font-inter-medium' },
  { label: 'Inter 600 SemiBold', className: 'font-inter-semibold' },
  { label: 'Inter 700 Bold', className: 'font-inter-bold' },
];

const CHIPS = ['Mood Swings', 'Bloating', 'Tiredness', 'Cramps'];

export default function TokenCheckScreen() {
  const insets = useSafeAreaInsets();
  const [pressCount, setPressCount] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);

  function toggle(chip: string) {
    setSelected((current) =>
      current.includes(chip) ? current.filter((item) => item !== chip) : [...current, chip],
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="w-full max-w-md self-center gap-6 p-4">
        <Text className="font-inter-bold text-2xl text-ink">Token check</Text>
        {__DEV__ ? (
          <Link href="/db-check" className="min-h-[48px] py-3 font-inter-semibold text-base text-ink underline">
            Open database checks
          </Link>
        ) : null}

        <View className="gap-3 rounded-3xl bg-surface p-4">
          <Text className="font-inter-semibold text-lg text-ink">Colors</Text>
          <View className="flex-row flex-wrap gap-3">
            {SWATCHES.map((swatch) => (
              <View key={swatch.name} className="w-20 gap-1">
                <View className={`h-14 rounded-2xl border border-mauve ${swatch.className}`} />
                <Text className="font-inter-medium text-xs text-ink">{swatch.name}</Text>
                <Text className="font-inter text-xs text-mauve">{swatch.hex}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="gap-2 rounded-3xl bg-surface p-4">
          {WEIGHTS.map((weight) => (
            <Text key={weight.label} className={`text-xl text-ink ${weight.className}`}>
              {weight.label}
            </Text>
          ))}
          <Text className="font-inter text-sm text-mauve">Secondary text in mauve</Text>
        </View>

        <Pressable
          role="button"
          onPress={() => setPressCount((count) => count + 1)}
          className="min-h-[48px] items-center justify-center rounded-full bg-primary px-6 active:bg-blush">
          <Text className="font-inter-semibold text-base text-ink">Primary button</Text>
        </Pressable>
        <Text className="text-center font-inter text-sm text-mauve">Pressed {pressCount} times</Text>

        <View className="flex-row flex-wrap gap-2">
          {CHIPS.map((chip) => {
            const isSelected = selected.includes(chip);
            return (
              <Pressable
                key={chip}
                role="checkbox"
                aria-checked={isSelected}
                onPress={() => toggle(chip)}
                className={`min-h-[48px] justify-center rounded-full border px-4 ${
                  isSelected ? 'border-ink bg-primary' : 'border-blush bg-surface'
                }`}>
                <Text className="font-inter-medium text-sm text-ink">
                  {isSelected ? `✓ ${chip}` : chip}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}
