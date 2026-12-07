// Month switcher, legend and grid.
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatDate, formatMonth } from '@/domain/dates';
import colors from '@/theme/colors';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface Marks {
  period: boolean;
  clots: boolean;
  predicted: boolean;
}

type Props = {
  month: string;
  weeks: string[][];
  selected: string;
  today: string;
  marksFor: (date: string) => Marks;
  onSelect: (date: string) => void;
  onStep: (months: 1 | -1) => void;
  /** Shown under the legend, e.g. why there is no prediction. */
  note: string | null;
};

// Android's dashed borders are unreliable on circles, so this one is drawn.
function DashedCircle({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={size / 2 - 1}
        stroke={colors.primary}
        strokeWidth={1.5}
        strokeDasharray="3 3"
        fill="none"
      />
    </Svg>
  );
}

function ArrowButton({ label, Icon, onPress }: { label: string; Icon: LucideIcon; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-[48px] w-[48px] items-center justify-center rounded-full bg-surface active:bg-blush">
      <Icon size={20} color={colors.ink} />
    </Pressable>
  );
}

function LegendItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="flex-row items-center gap-1">
      {children}
      <Text className="font-inter text-[11px] text-mauve">{label}</Text>
    </View>
  );
}

export function MonthCard({
  month,
  weeks,
  selected,
  today,
  marksFor,
  onSelect,
  onStep,
  note,
}: Props) {
  return (
    <View className="gap-2 rounded-3xl border border-blush px-1 py-3">
      <View className="flex-row items-center justify-between px-2">
        <ArrowButton label="Previous month" Icon={ChevronLeft} onPress={() => onStep(-1)} />
        <Text accessibilityRole="header" className="font-inter-semibold text-base text-ink">
          {formatMonth(month)}
        </Text>
        <ArrowButton label="Next month" Icon={ChevronRight} onPress={() => onStep(1)} />
      </View>

      <View className="flex-row flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <LegendItem label="Period Day">
          <View className="h-[12px] w-[12px] rounded-full bg-blush" />
        </LegendItem>
        <LegendItem label="Blood Clots">
          <View className="h-[6px] w-[6px] rounded-full bg-crimson" />
        </LegendItem>
        <LegendItem label="Predicted (estimate)">
          <View className="h-[12px] w-[12px]">
            <DashedCircle size={12} />
          </View>
        </LegendItem>
      </View>
      {note ? <Text className="px-3 text-center font-inter text-[11px] text-mauve">{note}</Text> : null}

      <View className="mx-2 h-[1px] bg-blush" />

      <View className="flex-row">
        {WEEKDAYS.map((day) => (
          <Text key={day} className="flex-1 text-center font-inter text-[11px] text-mauve">
            {day}
          </Text>
        ))}
      </View>

      {weeks.map((week) => (
        <View key={week[0]} className="flex-row">
          {week.map((date) => {
            const { period, clots, predicted } = marksFor(date);
            const isSelected = date === selected;
            const isToday = date === today;
            const outside = date.slice(0, 7) !== month.slice(0, 7);
            const description = [
              formatDate(date),
              isToday && 'today',
              period && 'period day',
              clots && 'blood clots',
              predicted && 'predicted period, estimate',
            ]
              .filter(Boolean)
              .join(', ');

            return (
              <Pressable
                key={date}
                role="button"
                accessibilityLabel={description}
                aria-selected={isSelected}
                onPress={() => onSelect(date)}
                className="h-[48px] flex-1 items-center justify-center"
                style={{ opacity: outside && !isSelected ? 0.45 : 1 }}>
                <View
                  className={`h-[34px] w-[34px] items-center justify-center rounded-full ${
                    isSelected ? 'border-2 border-crimson bg-primary' : period ? 'bg-blush' : ''
                  }`}>
                  {predicted && !isSelected ? <DashedCircle size={34} /> : null}
                  <Text
                    className={`text-[13px] ${
                      isSelected || isToday ? 'font-inter-bold' : 'font-inter'
                    } ${isToday ? 'underline' : ''} ${outside ? 'text-mauve' : 'text-ink'}`}>
                    {Number(date.slice(8))}
                  </Text>
                </View>
                <View
                  className={`mt-[1px] h-[5px] w-[5px] rounded-full ${clots ? 'bg-crimson' : ''}`}
                />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
