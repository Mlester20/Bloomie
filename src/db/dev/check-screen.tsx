// Temporary Milestone 1 screen. Dev builds only; see src/app/db-check.tsx.
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { runChecks, verifyRestartMarker, writeRestartMarker, type CheckResult } from './checks';

function Button({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-[48px] items-center justify-center rounded-full px-6 active:bg-blush ${
        disabled ? 'bg-blush' : 'bg-primary'
      }`}>
      <Text className="font-inter-semibold text-base text-ink">{label}</Text>
    </Pressable>
  );
}

export function CheckScreen() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<CheckResult[]>([]);
  const passed = results.filter((result) => result.passed).length;

  async function perform(work: () => Promise<{ message: string; results: CheckResult[] }>) {
    setBusy(true);
    setMessage('Working...');
    setResults([]);
    try {
      const outcome = await work();
      setMessage(outcome.message);
      setResults(outcome.results);
      for (const result of outcome.results) {
        console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.name} ${result.detail}`);
      }
    } catch (error) {
      setMessage(`FAIL: ${String(error)}`);
      console.error(error);
    }
    setBusy(false);
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="gap-3 p-4">
        <Link href="/" className="min-h-[48px] py-3 font-inter-medium text-base text-ink">
          ‹ Back
        </Link>
        <Text className="font-inter-bold text-2xl text-ink">Database checks</Text>
        <Text className="font-inter text-sm text-mauve">
          Uses throwaway databases only. Your real data is not touched.
        </Text>

        <Button
          label="Run checks"
          disabled={busy}
          onPress={() =>
            perform(async () => ({ message: '', results: await runChecks() }))
          }
        />
        <Button
          label="1. Write restart marker"
          disabled={busy}
          onPress={() => perform(async () => ({ message: await writeRestartMarker(), results: [] }))}
        />
        <Button
          label="2. Verify after restart"
          disabled={busy}
          onPress={() =>
            perform(async () => ({ message: '', results: [await verifyRestartMarker()] }))
          }
        />

        {message ? <Text className="font-inter text-base text-ink">{message}</Text> : null}
        {results.length > 0 ? (
          <Text className="font-inter-bold text-lg text-ink">
            {passed} of {results.length} passed
          </Text>
        ) : null}
        {results.map((result) => (
          <View key={result.name} className="gap-1 rounded-2xl bg-surface p-3">
            <Text className={`font-inter-bold text-sm ${result.passed ? 'text-ink' : 'text-crimson'}`}>
              {result.passed ? '✓ PASS' : '✗ FAIL'}
            </Text>
            <Text className="font-inter text-sm text-ink">{result.name}</Text>
            {result.detail ? (
              <Text selectable className="font-inter text-xs text-mauve">
                {result.detail}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
