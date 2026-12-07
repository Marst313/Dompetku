import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { label: string; selected?: boolean; onPress: () => void; /** Isi lebar induk (grid). */ block?: boolean };

/**
 * Chip pilihan — Figma `Chip · *`: pad 10/14, r20, Label/Medium.
 * Dipilih: isi primary (tanpa garis, tinggi 40); biasa: kartu + garis 1 (tinggi 42).
 */
export function Chip({ label, selected = false, onPress, block }: Props) {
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
        block && styles.block,
        pressed && { opacity: 0.7 },
      ]}>
      <AppText variant="labelMedium" color={selected ? 'textOnPrimary' : 'textPrimary'}>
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
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `Tambah sub kategori ${label.toLowerCase()}`}
      style={({ pressed }) => [
        styles.chip,
        styles.add,
        { borderColor: colors.borderStrong, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon name="plusSm" color={colors.textSecondary} />
      <AppText variant="labelMedium" color="textSecondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 20, flexDirection: 'row', alignItems: 'center' },
  add: { borderWidth: 1, paddingHorizontal: 12, gap: 4 },
  block: { justifyContent: 'center' },
});
