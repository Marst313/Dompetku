import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

type Props = {
  label: string;
  icon: IconName;
  color: CategoryColor;
  selected: boolean;
  onPress: () => void;
};

/**
 * Tile kategori — Figma `Tile · *`: pad 10/4, gap 6, r16.
 * Dipilih: latar primary-soft + garis 1.5 primary; biasa: kartu + garis 1 border.
 */
export function CategoryTile({ label, icon, color, selected, onPress }: Props) {
  const { colors, categoryColors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        selected
          ? { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1.5 }
          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
        pressed && !selected && { opacity: 0.7 },
      ]}>
      <IconChip icon={icon} color={categoryColors[color]} />
      <AppText variant="overline" color={selected ? 'primary' : 'textPrimary'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16 },
});
