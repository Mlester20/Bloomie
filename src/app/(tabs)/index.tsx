import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import type { DailyLog, DailyLogChanges } from '@/db/repositories/daily-logs';
import { formatDate } from '@/domain/dates';
import { useProfile } from '@/features/profile/profile-context';
import { ClotSelector } from '@/features/today/components/clot-selector';
import { FlowSelector } from '@/features/today/components/flow-selector';
import { MedicationCard } from '@/features/today/components/medication-card';
import { NewPeriodLine } from '@/features/today/components/new-period-line';
import { PadsStepper } from '@/features/today/components/pads-stepper';
import { PainSection } from '@/features/today/components/pain-section';
import { Section } from '@/features/today/components/section';
import { SymptomChips } from '@/features/today/components/symptom-chips';
import { useTodayLog } from '@/features/today/use-today-log';
import colors from '@/theme/colors';

export default function TodayScreen() {
  const { profile } = useProfile();
  const { today, state, controller } = useTodayLog();
  const { data, symptoms, unsavedDates, loadError } = state;
  const date = data?.date ?? today;
  // While a new day loads, the old one stays visible but cannot be changed.
  const stale = data !== null && data.date !== today;

  const edit = (change: (log: DailyLog) => DailyLogChanges | null) => {
    controller.edit(date, change);
  };

  return (
    <View className="flex-1 bg-background">
      <Screen
        title={`Hi, ${profile?.nickname ?? ''}!`}
        subtitle={formatDate(date)}
        action={
          <View className="flex-row items-center gap-2">
            {data ? (
              <View className="min-h-[36px] justify-center rounded-full bg-primary px-3">
                <Text className="font-inter-semibold text-xs text-ink">
                  {data.cycleDay === null ? 'Log your period' : `Cycle Day ${data.cycleDay}`}
                </Text>
              </View>
            ) : null}
            <Pressable
              role="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
              className="h-[48px] w-[48px] items-center justify-center rounded-full bg-surface active:bg-blush">
              <Settings size={22} color={colors.ink} />
            </Pressable>
          </View>
        }>
        <MedicationCard />

        {data ? (
          <View
            key={data.date}
            className="gap-5"
            style={{ opacity: stale ? 0.5 : 1, pointerEvents: stale ? 'none' : 'auto' }}>
            <Section title="Menstrual flow">
              <FlowSelector
                value={data.log.flow}
                // Tapping the selected option again clears it back to "not logged".
                onPress={(flow) => edit((log) => ({ flow: log.flow === flow ? null : flow }))}
              />
              <PadsStepper
                value={data.log.padsUsed}
                onStep={(step) =>
                  edit((log) => {
                    const padsUsed = Math.min(50, Math.max(0, log.padsUsed + step));
                    return padsUsed === log.padsUsed ? null : { padsUsed };
                  })
                }
              />
              {data.newPeriod && data.log.flow !== null && data.log.flow >= 1 ? (
                <NewPeriodLine
                  state={data.newPeriod}
                  onChange={(cycleStartOverride) =>
                    edit((log) =>
                      log.flow !== null && log.flow >= 1 ? { cycleStartOverride } : null,
                    )
                  }
                />
              ) : null}
            </Section>

            <Section title="Blood clots">
              <ClotSelector
                value={data.log.clots}
                onPress={(clots) => edit((log) => ({ clots: log.clots === clots ? null : clots }))}
              />
            </Section>

            <PainSection value={data.log.pain} onChange={(pain) => edit(() => ({ pain }))} />

            <Section
              title="Symptoms"
              aside={<Text className="font-inter text-xs text-mauve">Select all that apply</Text>}>
              <SymptomChips
                symptoms={symptoms}
                selected={data.log.symptomIds}
                onToggle={(id) =>
                  edit((log) => ({
                    symptomIds: log.symptomIds.includes(id)
                      ? log.symptomIds.filter((other) => other !== id)
                      : [...log.symptomIds, id],
                  }))
                }
              />
            </Section>
          </View>
        ) : null}
      </Screen>

      {/* Outside the scroll view, so it is visible wherever the user has scrolled. */}
      {unsavedDates.length > 0 || loadError ? (
        <View className="px-4 pb-3">
          <Card className="gap-2 border border-crimson">
            <Text accessibilityRole="alert" className="font-inter-semibold text-sm text-crimson">
              {unsavedDates.length > 0
                ? `Not saved: your changes for ${unsavedDates.map(formatDate).join(' and ')}.`
                : 'Bloomi could not load this day. Nothing has been deleted.'}
            </Text>
            <Button
              label="Retry"
              variant="secondary"
              onPress={() => {
                if (unsavedDates.length > 0) controller.retry();
                else controller.refresh();
              }}
            />
          </Card>
        </View>
      ) : null}
    </View>
  );
}
