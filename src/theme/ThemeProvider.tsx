import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { categoryPalette, palette, type CategoryColor, type ColorScheme, type ThemeColors } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'pref.theme';

type ThemeContextValue = {
  scheme: ColorScheme;
  colors: ThemeColors;
  categoryColors: Record<CategoryColor, string>;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readPreference(): ThemePreference {
  const v = Storage.getItemSync(STORAGE_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

export function ThemeProvider({ children }: PropsWithChildren) {
  // Dibaca sinkron supaya tidak ada kedipan tema saat app dibuka.
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const system = useColorScheme();

  useEffect(() => {
    // Komponen native (keyboard, alert, date picker) ikut tema pilihan.
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const setPreference = useCallback((pref: ThemePreference) => {
    Storage.setItemSync(STORAGE_KEY, pref);
    setPreferenceState(pref);
  }, []);

  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      colors: palette[scheme],
      categoryColors: categoryPalette[scheme],
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );

  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    const c = palette[scheme];
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: c.primary,
        background: c.canvas,
        card: c.card,
        text: c.textPrimary,
        border: c.border,
      },
    };
  }, [scheme]);

  return (
    <ThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navigationTheme}>{children}</NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme harus dipakai di dalam <ThemeProvider>');
  return ctx;
}
