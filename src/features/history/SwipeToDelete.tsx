/** Geser baris ke kiri untuk menghapus (§9 Riwayat). Area aksi tidak ada di Figma: status/expense + ikon. */
import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

const ACTION_WIDTH = 88;

export function SwipeToDelete({ onDelete, children }: PropsWithChildren<{ onDelete: () => void }>) {
  const { colors, scheme } = useTheme();
  // Teks di atas merah: putih pada tema terang, gelap pada tema gelap (expense dark = #FF8A80).
  const fg = scheme === 'light' ? '#FFFFFF' : colors.canvas;

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      onSwipeableOpen={onDelete}
      renderRightActions={() => (
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel="Hapus transaksi"
          style={[styles.action, { backgroundColor: colors.expense }]}>
          <Icon name="trash" color={fg} size={20} />
          <AppText variant="overline" style={{ color: fg }}>
            Hapus
          </AppText>
        </Pressable>
      )}>
      {children}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  action: { width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
