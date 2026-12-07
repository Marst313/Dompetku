import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  title: string;
  subtitle: string;
  icon?: { name: IconName; color: string };
  /** Keadaan terpilih tidak ada di Figma: latar primary-soft + garis primary (lebar garis tetap 1). */
  selected?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityRole?: 'button' | 'radio';
};

/**
 * Chip kartu — Figma `QuickChip · *` (Catat Cepat & filter Riwayat):
 * r18, garis 1, pad 10/16/10/10, gap 10, bayangan #0D2614 6% (0,4, blur 16).
 */
export function CardChip({ title, subtitle, icon, selected, onPress, onLongPress, accessibilityRole = 'button' }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityRole === 'radio' ? { selected: !!selected } : undefined}
      accessibilityLabel={`${title}, ${subtitle}`}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.card,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      {icon && <IconChip icon={icon.name} color={icon.color} />}
      <View>
        <AppText variant="labelMedium" color={selected ? 'primary' : 'textPrimary'} numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 16,
    borderRadius: 18,
    borderWidth: 1,
    boxShadow: '0px 4px 16px 0px rgba(13, 38, 20, 0.06)',
  },
});
