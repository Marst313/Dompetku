import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { useBottomPadding } from '@/theme/insets';

/** Area tombol menempel di bawah — Figma `Sticky · Simpan`: pad 12/20/28, garis atas 1. */
/**
 * `keyboardOpen`: saat keyboard terbuka tidak ada home indicator di bawah tombol,
 * jadi padding bawah disamakan dengan padding atas (12).
 */
export function StickyFooter({ children, keyboardOpen = false }: PropsWithChildren<{ keyboardOpen?: boolean }>) {
  const { colors } = useTheme();
  const safePadding = useBottomPadding(28);
  const paddingBottom = keyboardOpen ? 12 : safePadding;
  return (
    <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom }]}>
      {children}
    </View>
  );
}

/** Tinggi footer pada iPhone acuan (1 + 12 + 56 + 28). */
export const STICKY_FOOTER_HEIGHT = 97;

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 20 },
});
