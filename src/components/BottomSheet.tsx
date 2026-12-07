/**
 * Bottom sheet — gaya Figma `Bottom Sheet · Catat Cepat` (frame 02):
 * scrim overlay/scrim, sudut atas 28, pad 8/20/28, gap 16, grabber 36×4, tombol tutup 44 (surface/chip).
 */
import { useIsFocused } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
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
}>;

export function BottomSheet({ visible, title, onClose, icon, subtitle, children }: Props) {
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
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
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
});
