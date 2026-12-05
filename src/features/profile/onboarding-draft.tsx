// What has been typed during onboarding. Nothing is saved until Get Started.
import { createContext, use, useState, type PropsWithChildren } from 'react';

import { DEFAULT_AGE } from './validation';

type Draft = {
  nickname: string;
  setNickname: (nickname: string) => void;
  age: number;
  setAge: (age: number) => void;
};

const DraftContext = createContext<Draft | null>(null);

export function useOnboardingDraft(): Draft {
  const draft = use(DraftContext);
  if (!draft) throw new Error('useOnboardingDraft needs OnboardingDraftProvider');
  return draft;
}

export function OnboardingDraftProvider({ children }: PropsWithChildren) {
  const [nickname, setNickname] = useState('');
  const [age, setAge] = useState(DEFAULT_AGE);
  return <DraftContext value={{ nickname, setNickname, age, setAge }}>{children}</DraftContext>;
}
