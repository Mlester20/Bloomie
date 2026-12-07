import { Apple, Brain, CircleDot, Moon, Smile, Wind, Zap, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { Symptom } from '@/db/repositories/daily-logs';
import colors from '@/theme/colors';

const ICONS: Record<string, LucideIcon> = {
  mood_swings: Smile,
  bloating: Wind,
  tiredness: Moon,
  cramps: Zap,
  acne: CircleDot,
  cravings: Apple,
  headache: Brain,
};

type Props = { symptoms: Symptom[]; selected: number[]; onToggle: (id: number) => void };

export function SymptomChips({ symptoms, selected, onToggle }: Props) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {symptoms.map((symptom) => {
        const on = selected.includes(symptom.id);
        const Icon = ICONS[symptom.code] ?? CircleDot;
        return (
          <Pressable
            key={symptom.id}
            role="button"
            aria-selected={on}
            onPress={() => onToggle(symptom.id)}
            className={`min-h-[48px] flex-row items-center gap-1.5 rounded-full border px-3 ${
              on ? 'border-primary bg-blush' : 'border-surface bg-surface'
            }`}>
            <Icon size={15} color={on ? colors.crimson : colors.mauve} />
            <Text className={`text-[13px] ${on ? 'font-inter-semibold text-ink' : 'font-inter text-mauve'}`}>
              {symptom.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
