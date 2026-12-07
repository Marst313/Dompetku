/** Sembunyikan nominal (ikon mata di Beranda & Aset) — satu preferensi, ikut berubah di semua layar. */
import { useSyncExternalStore } from 'react';

import { prefs } from '@/lib/prefs';

const KEY = 'pref.hideAmounts';
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const read = () => prefs.get(KEY) === '1';

export function useHideAmounts(): [boolean, () => void] {
  const hidden = useSyncExternalStore(subscribe, read, read);
  const toggle = () => {
    prefs.set(KEY, hidden ? null : '1');
    listeners.forEach((l) => l());
  };
  return [hidden, toggle];
}

export const HIDDEN_AMOUNT = 'Rp••••••';
