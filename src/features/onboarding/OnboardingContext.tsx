import { count } from 'drizzle-orm';
import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import { db } from '@/db/client';
import { categories } from '@/db/schema';
import { prefs } from '@/lib/prefs';

const KEY = 'app.onboarded';

type Value = { onboarded: boolean; complete: () => void };

const OnboardingContext = createContext<Value>({ onboarded: true, complete: () => {} });

/** Sudah melewati onboarding bila tandanya ada, atau data sudah pernah dibuat (pengguna lama). */
function readOnboarded(): boolean {
  if (prefs.get(KEY) === '1') return true;
  const [{ value }] = db.select({ value: count() }).from(categories).all();
  if (value > 0) {
    prefs.set(KEY, '1');
    return true;
  }
  return false;
}

export function OnboardingProvider({ children }: PropsWithChildren) {
  const [onboarded, setOnboarded] = useState(readOnboarded);
  const complete = useCallback(() => {
    prefs.set(KEY, '1');
    setOnboarded(true);
  }, []);
  const value = useMemo(() => ({ onboarded, complete }), [onboarded, complete]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export const useOnboarding = () => useContext(OnboardingContext);
