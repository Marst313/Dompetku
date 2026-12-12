/**
 * Kerangka layar ber-header hijau: latar kanvas, status bar yang mengikuti posisi gulir
 * (`useHeaderStatusBar`), dan latar hijau di balik area overscroll atas (agar tarikan ke bawah tidak
 * memperlihatkan kanvas di atas header).
 */
import { StatusBar } from 'expo-status-bar';
import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import type { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useTheme } from '@/theme/ThemeProvider';

type Props = PropsWithChildren<{ statusBar: Pick<ReturnType<typeof useHeaderStatusBar>, 'style'> }>;

export function HeaderScreen({ statusBar, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
});
