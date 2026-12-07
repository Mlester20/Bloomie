// A system dialog with a Cancel button. The web variant (ask.web.ts) uses the browser's.
import { Alert } from 'react-native';

export type Choice = { label: string; onPress: () => void };

export function ask(title: string, message: string, choices: Choice[]): void {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    ...choices.map(({ label, onPress }) => ({ text: label, onPress })),
  ]);
}

export function tell(title: string, message: string): void {
  Alert.alert(title, message);
}
