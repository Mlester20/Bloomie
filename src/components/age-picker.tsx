import { useRef } from 'react';
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { MAX_AGE, MIN_AGE } from '@/features/profile/validation';

const ROW = 56;
const VISIBLE_ROWS = 5;
const PADDING = ROW * Math.floor(VISIBLE_ROWS / 2);
const AGES = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, index) => MIN_AGE + index);

const clamp = (age: number) => Math.min(MAX_AGE, Math.max(MIN_AGE, age));
const offsetOf = (age: number) => (age - MIN_AGE) * ROW;

type Props = {
  value: number;
  onChange: (age: number) => void;
};

export function AgePicker({ value, onChange }: Props) {
  const scroll = useRef<ScrollViewInstance>(null);

  function select(age: number) {
    const next = clamp(age);
    onChange(next);
    scroll.current?.scrollTo({ y: offsetOf(next), animated: true });
  }

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Age"
      accessibilityValue={{ text: `${value} years` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        select(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
      style={{ height: ROW * VISIBLE_ROWS }}>
      {/* The highlighted box behind the middle row. */}
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 rounded-3xl border border-blush bg-surface"
        style={{ top: PADDING - 10, height: ROW + 20 }}
      />
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: PADDING }}
        // Jump to the starting age once the list has a size.
        onLayout={() => scroll.current?.scrollTo({ y: offsetOf(value), animated: false })}
        onScroll={(event) => {
          const age = clamp(MIN_AGE + Math.round(event.nativeEvent.contentOffset.y / ROW));
          if (age !== value) onChange(age);
        }}>
        {AGES.map((age) => {
          const distance = Math.abs(age - value);
          return (
            <Pressable
              key={age}
              onPress={() => select(age)}
              className="flex-row items-center justify-center"
              style={{ height: ROW, opacity: distance > 1 ? 0.7 : 1 }}>
              {distance === 0 ? (
                <View className="flex-row items-baseline gap-2">
                  <Text className="font-inter-bold text-[44px] text-ink">{age}</Text>
                  <Text className="font-inter text-base text-mauve">years</Text>
                </View>
              ) : (
                <Text className={`font-inter text-mauve ${distance === 1 ? 'text-2xl' : 'text-[22px]'}`}>
                  {age}
                </Text>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
