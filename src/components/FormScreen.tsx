/**
 * Kerangka layar form (Tambah/Ubah transaksi, Aset, Kategori, Emas):
 * header hijau + isi yang bisa digulir + tombol sticky di bawah, semuanya naik di atas keyboard.
 * `overlay` (mis. BottomSheet) dirender di luar area keyboard agar sheet mengatur keyboard-nya sendiri.
 */
import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { HeaderScreen } from '@/components/HeaderScreen';
import { KeyboardSafeView } from '@/components/KeyboardSafeView';
import { StickyFooter } from '@/components/StickyFooter';
import type { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { useTheme } from '@/theme/ThemeProvider';

type Props = PropsWithChildren<{
  statusBar: ReturnType<typeof useHeaderStatusBar>;
  /** Isi tombol sticky (biasanya PrimaryButton). */
  footer: ReactNode;
  /** Pesan error di atas tombol sticky. */
  footerError?: string | null;
  overlay?: ReactNode;
  /** Tutup keyboard saat isi digeser. */
  dismissKeyboardOnDrag?: boolean;
  /** Dipanggil saat pengguna mulai menggeser isi (mis. menutup keypad kalkulator). */
  onDragStart?: () => void;
}>;

export function FormScreen({
  statusBar,
  footer,
  footerError,
  overlay,
  dismissKeyboardOnDrag,
  onDragStart,
  children,
}: Props) {
  const { colors } = useTheme();
  return (
    <HeaderScreen statusBar={statusBar}>
      <KeyboardSafeView>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={dismissKeyboardOnDrag ? 'on-drag' : 'none'}
          onScroll={statusBar.onScroll}
          onScrollBeginDrag={onDragStart}
          scrollEventThrottle={32}>
          {children}
        </ScrollView>
        <StickyFooter error={footerError}>{footer}</StickyFooter>
      </KeyboardSafeView>
      {overlay}
    </HeaderScreen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
});
