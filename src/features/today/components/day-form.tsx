// The log controls for one day, shared by Today and the editor.
import { Text, View } from 'react-native';

import type { DailyLog, DailyLogChanges, Symptom } from '@/db/repositories/daily-logs';

import type { DayData } from '../day-controller';
import { ClotSelector } from './clot-selector';
import { FlowSelector } from './flow-selector';
import { NewPeriodLine } from './new-period-line';
import { PadsStepper } from './pads-stepper';
import { PainSection } from './pain-section';
import { Section } from './section';
import { SymptomChips } from './symptom-chips';

const PADS_MAX = 50;

type Props = {
  data: DayData;
  symptoms: Symptom[];
  isToday: boolean;
  onEdit: (change: (log: DailyLog) => DailyLogChanges | null) => void;
  disabled?: boolean;
};

export function DayForm({ data, symptoms, isToday, onEdit, disabled = false }: Props) {
  const { log } = data;
  const hasFlow = log.flow !== null && log.flow >= 1;

  return (
    <View
      className="gap-5"
      style={{ opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
      <Section title="Menstrual flow">
        <FlowSelector
          value={log.flow}
          // Tapping the selected option again clears it back to "not logged".
          onPress={(flow) => onEdit((now) => ({ flow: now.flow === flow ? null : flow }))}
        />
        <PadsStepper
          label={isToday ? 'Pads Used Today' : 'Pads Used'}
          value={log.padsUsed}
          onStep={(step) =>
            onEdit((now) => {
              const padsUsed = Math.min(PADS_MAX, Math.max(0, now.padsUsed + step));
              return padsUsed === now.padsUsed ? null : { padsUsed };
            })
          }
        />
        {data.newPeriod && hasFlow ? (
          <NewPeriodLine
            state={data.newPeriod}
            isToday={isToday}
            onChange={(cycleStartOverride) =>
              onEdit((now) =>
                now.flow !== null && now.flow >= 1 ? { cycleStartOverride } : null,
              )
            }
          />
        ) : null}
      </Section>

      <Section title="Blood clots">
        <ClotSelector
          value={log.clots}
          onPress={(clots) => onEdit((now) => ({ clots: now.clots === clots ? null : clots }))}
        />
      </Section>

      <PainSection value={log.pain} onChange={(pain) => onEdit(() => ({ pain }))} />

      <Section
        title="Symptoms"
        aside={<Text className="font-inter text-xs text-mauve">Select all that apply</Text>}>
        <SymptomChips
          symptoms={symptoms}
          selected={log.symptomIds}
          onToggle={(id) =>
            onEdit((now) => ({
              symptomIds: now.symptomIds.includes(id)
                ? now.symptomIds.filter((other) => other !== id)
                : [...now.symptomIds, id],
            }))
          }
        />
      </Section>
    </View>
  );
}
