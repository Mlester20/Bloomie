// Web preview only: React Native's Alert does nothing in a browser. OK takes the last choice.
import type { Choice } from './ask';

export type { Choice };

export function ask(title: string, message: string, choices: Choice[]): void {
  if (window.confirm(`${title}\n\n${message}`)) choices.at(-1)?.onPress();
}

export function tell(title: string, message: string): void {
  window.alert(`${title}\n\n${message}`);
}
