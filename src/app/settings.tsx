import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Text, View } from 'react-native';

import { AgePicker } from '@/components/age-picker';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Screen } from '@/components/screen';
import { useProfile } from '@/features/profile/profile-context';
import { DEFAULT_AGE, nicknameError } from '@/features/profile/validation';
import { ReminderTests } from '@/features/meds/components/reminder-tests';

export default function SettingsScreen() {
  const { profile, save, deleteAll } = useProfile();
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [age, setAge] = useState(profile?.ageYears ?? DEFAULT_AGE);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function perform(work: () => Promise<void>, failure: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (reason) {
      console.error(failure, reason);
      setError(failure);
      setConfirming(false);
    }
    setBusy(false);
  }

  function saveChanges() {
    if (nicknameError(nickname)) return;
    perform(async () => {
      await save(nickname, age);
      router.back();
    }, 'Could not save. Please try again.');
  }

  return (
    <Screen title="Settings" above={<BackButton onPress={() => router.back()} />}>
      <Input
        label="Your nickname"
        value={nickname}
        onChangeText={setNickname}
        error={nicknameError(nickname)}
        autoCapitalize="words"
        autoCorrect={false}
      />
      <View className="gap-2">
        <Text className="font-inter-medium text-[13px] text-ink">Your age</Text>
        <AgePicker value={age} onChange={setAge} />
      </View>
      <Button label="Save changes" onPress={saveChanges} disabled={busy || !!nicknameError(nickname)} />
      {error ? <Text className="font-inter-medium text-sm text-crimson">{error}</Text> : null}

      <Card className="gap-3">
        <Text className="font-inter-semibold text-base text-ink">Your data</Text>
        <Text className="font-inter text-sm text-mauve">
          Removes your profile, logs and medications from this phone.
        </Text>
        <Button label="Delete all data" variant="secondary" onPress={() => setConfirming(true)} />
      </Card>

      {/* Development build only; not in the standalone app. */}
      {__DEV__ ? <ReminderTests /> : null}

      <Modal
        transparent
        visible={confirming}
        animationType="fade"
        onRequestClose={() => setConfirming(false)}>
        <View className="flex-1 justify-center p-6" style={{ backgroundColor: 'rgba(43,35,38,0.5)' }}>
          <View className="w-full max-w-md gap-3 self-center rounded-3xl bg-background p-6">
            <Text accessibilityRole="header" className="font-inter-bold text-xl text-ink">
              Delete all data?
            </Text>
            <Text className="font-inter text-sm text-ink">
              Your profile, logs and medications will be removed from this phone. This cannot be
              undone.
            </Text>
            <Button
              label="Delete everything"
              variant="danger"
              disabled={busy}
              onPress={() => perform(deleteAll, 'Could not delete. Nothing was removed.')}
            />
            <Button label="Cancel" variant="secondary" onPress={() => setConfirming(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
