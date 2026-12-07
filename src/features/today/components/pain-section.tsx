import Slider from '@react-native-community/slider';
import { useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { PAIN_MAX, painLabel } from '@/domain/pain';
import colors from '@/theme/colors';

import { Section } from './section';

type Props = { value: number | null; onChange: (value: number | null) => void };

function describe(pain: number | null): string {
  if (pain === null) return 'Not logged';
  const label = painLabel(pain);
  return `${pain}/10 • ${pain === 0 ? label : `${label} Pain`}`;
}

export function PainSection({ value, onChange }: Props) {
  // The value under the finger while dragging; it is saved once, on release.
  const [dragging, setDragging] = useState<number | null>(null);
  const touching = useRef(false);
  // The slider passes 0 to Android as "no value", so it is re-created to move the thumb back.
  const [resets, setResets] = useState(0);
  const shown = dragging ?? value;
  const unset = shown === null;

  const setFromLink = (next: number | null) => {
    setResets((count) => count + 1);
    onChange(next);
  };

  return (
    <Section
      title="Pain level"
      aside={
        <Text className={`font-inter-medium text-[13px] ${unset ? 'text-mauve' : 'text-crimson'}`}>
          {describe(shown)}
        </Text>
      }>
      <Slider
        key={resets}
        accessibilityLabel={`Pain level, ${describe(shown)}`}
        value={value ?? 0}
        minimumValue={0}
        maximumValue={PAIN_MAX}
        step={1}
        minimumTrackTintColor={unset ? colors.blush : colors.primary}
        maximumTrackTintColor={colors.blush}
        thumbTintColor={unset ? colors.mauve : colors.primary}
        style={{ height: 40 }}
        onSlidingStart={() => {
          touching.current = true;
        }}
        onValueChange={(next) => {
          if (touching.current) setDragging(Math.round(next));
          // A screen reader changes the value without touching. (Web also reports changes
          // that nobody made, so it is left out.)
          else if (Platform.OS === 'android') onChange(Math.round(next));
        }}
        onSlidingComplete={(next) => {
          touching.current = false;
          setDragging(null);
          onChange(Math.round(next));
        }}
      />
      {/* The links are 48 tall for touch; pull the next section back up. */}
      <View className="-mb-5 flex-row justify-between">
        <Pressable
          role="button"
          accessibilityLabel="Record no pain"
          onPress={() => setFromLink(0)}
          className="min-h-[48px] justify-start">
          <Text className="font-inter text-[11px] text-mauve">0 · No pain</Text>
        </Pressable>
        {value !== null ? (
          <Pressable
            role="button"
            accessibilityLabel="Clear pain level"
            onPress={() => setFromLink(null)}
            className="min-h-[48px] min-w-[48px] items-center">
            <Text className="font-inter-semibold text-[13px] text-crimson underline">Clear</Text>
          </Pressable>
        ) : null}
        <Text className="font-inter text-[11px] text-mauve">10 · Severe</Text>
      </View>
    </Section>
  );
}
