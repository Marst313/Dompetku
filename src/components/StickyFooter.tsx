import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';
import { useTheme } from '@/theme/ThemeProvider';
import { useBottomPadding } from '@/theme/insets';

/**
 * Area tombol menempel di bawah — Figma `Sticky · Simpan`: pad 12/20/28, garis atas 1.
 * Saat keyboard terbuka tidak ada home indicator di bawah tombol, jadi padding bawah = padding atas (12).
 * `error`: pesan (Caption, merah) di atas tombol.
 */
export function StickyFooter({ children, error }: PropsWithChildren<{ error?: string | null }>) {
  const { colors } = useTheme();
  const keyboardOpen = useKeyboardVisible();
  const safePadding = useBottomPadding(28);
  const paddingBottom = keyboardOpen ? 12 : safePadding;
  return (
    <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom }]}>
      {error ? (
        <AppText variant="caption" color="expense" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

/** Tinggi footer pada iPhone acuan (1 + 12 + 56 + 28). */
export const STICKY_FOOTER_HEIGHT = 97;

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 20 },
  error: { marginBottom: 8, textAlign: 'center' },
});
