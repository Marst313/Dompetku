/** Preferensi kecil (key–value, sinkron) — disimpan di expo-sqlite/kv-store. */
import Storage from 'expo-sqlite/kv-store';

export const prefs = {
  get(key: string): string | null {
    return Storage.getItemSync(key);
  },
  set(key: string, value: string | null) {
    if (value === null) Storage.removeItemSync(key);
    else Storage.setItemSync(key, value);
  },
};

export const PREF = {
  lastCategory: (kind: 'expense' | 'income') => `form.lastCategory.${kind}`,
  lastAsset: 'form.lastAsset',
  lastToAsset: 'form.lastToAsset',
} as const;
