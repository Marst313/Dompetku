import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Isi lebar induk (grid). */
  block?: boolean;
  /** `small`: pad 6/12, Caption/Strong — untuk daftar rapat (sub kategori di Tambah Transaksi). */
  size?: 'default' | 'small';
};

/**
 * Chip pilihan — Figma `Chip · *`: pad 10/14, r20, Label/Medium.
 * Dipilih: isi primary (tanpa garis, tinggi 40); biasa: kartu + garis 1 (tinggi 42).
 * Ukuran `small` selalu bergaris 1 agar tinggi tidak berubah saat dipilih.
 */
export function Chip({ label, selected = false, onPress, block, size = 'default' }: Props) {
  const small = size === 'small';
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
        small && styles.small,
        small && selected && { borderWidth: 1, borderColor: colors.primary },
        block && styles.block,
        pressed && { opacity: 0.7 },
      ]}>
      <AppText variant={small ? 'captionStrong' : 'labelMedium'} color={selected ? 'textOnPrimary' : 'textPrimary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Chip tambah — Figma `Chip · Baru`: garis border/strong, ikon plus 16 + label, pad 10/12, gap 4. */
export function AddChip({
  label,
  onPress,
  accessibilityLabel,
  size = 'default',
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  size?: Props['size'];
}) {
  const { colors } = useTheme();
  const small = size === 'small';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `Tambah sub kategori ${label.toLowerCase()}`}
      style={({ pressed }) => [
        styles.chip,
        styles.add,
        small && styles.small,
        { borderColor: colors.borderStrong, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon name="plusSm" color={colors.textSecondary} size={small ? 14 : undefined} />
      <AppText variant={small ? 'captionStrong' : 'labelMedium'} color="textSecondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, flexDirection: 'row', alignItems: 'center' },
  add: { borderWidth: 1, paddingHorizontal: 12, gap: 4 },
  small: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16 },
  block: { justifyContent: 'center' },
});
