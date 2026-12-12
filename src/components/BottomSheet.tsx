/**
 * Bottom sheet — gaya Figma `Bottom Sheet · Catat Cepat` (frame 02):
 * scrim overlay/scrim, sudut atas 28, pad 8/20/28, gap 16, grabber 36×4, tombol tutup 44 (surface/chip).
 * Sheet naik di atas keyboard (iOS & Android) lewat `KeyboardSafeView`.
 */
import { useIsFocused } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { KeyboardSafeView } from '@/components/KeyboardSafeView';
import { useTheme } from '@/theme/ThemeProvider';
import { useBottomPadding } from '@/theme/insets';

type Props = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Elemen kiri judul (Figma: IconChip 48). */
  icon?: ReactNode;
  /** Keterangan di bawah judul (Caption/Default). */
  subtitle?: string;
  /**
   * Bungkus isi dengan ScrollView — untuk sheet berisi input: bila ruang di atas keyboard sempit, isi tetap
   * bisa digulir sampai tombolnya. Jangan dipakai bila isinya sudah punya daftar bergulir sendiri.
   */
  scrollable?: boolean;
}>;

export function BottomSheet({ visible, title, onClose, icon, subtitle, scrollable = false, children }: Props) {
  const { colors } = useTheme();
  const paddingBottom = useBottomPadding(28);
  // Modal RN tetap tampil di atas layar lain bila layarnya kehilangan fokus (mis. pindah rute) —
  // jadi sheet hanya terlihat selama layar pemiliknya aktif.
  const focused = useIsFocused();

  return (
    <Modal
      visible={visible && focused}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <KeyboardSafeView style={styles.root}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tutup"
        />
        <Animated.View
          entering={SlideInDown.duration(260)}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.card, paddingBottom }]}>
          <View style={styles.grabberRow}>
            <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          </View>
          <View style={styles.header}>
            {icon}
            <View style={styles.title}>
              <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
                {title}
              </AppText>
              {subtitle ? (
                <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                  {subtitle}
                </AppText>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              style={({ pressed }) => [styles.close, { backgroundColor: colors.chip, opacity: pressed ? 0.7 : 1 }]}>
              <Icon name="close" color={colors.textPrimary} />
            </Pressable>
          </View>
          {scrollable ? (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              bounces={false}>
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </Animated.View>
      </KeyboardSafeView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 8,
    paddingHorizontal: 20,
    gap: 16,
    maxHeight: '90%',
  },
  grabberRow: { alignItems: 'center' },
  grabber: { width: 36, height: 4, borderRadius: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  title: { flex: 1 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  // Jarak antar isi sama dengan `gap` sheet.
  scrollContent: { gap: 16 },
});
