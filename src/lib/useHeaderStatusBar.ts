import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

/**
 * Status bar putih di atas header hijau; gelap (tema terang) setelah header tergulir lewat.
 * `style` null bila layar tidak fokus, supaya tab tersembunyi tidak menimpa status bar tab aktif.
 */
export function useHeaderStatusBar() {
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [past, setPast] = useState(false);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = headerHeight > 0 && e.nativeEvent.contentOffset.y > headerHeight - insets.top;
    if (next !== past) setPast(next);
  };
  const onHeaderLayout = (e: LayoutChangeEvent) => setHeaderHeight(e.nativeEvent.layout.height);
  const style: 'light' | 'dark' | null = !focused ? null : past && scheme === 'light' ? 'dark' : 'light';

  return { style, onScroll, onHeaderLayout };
}
