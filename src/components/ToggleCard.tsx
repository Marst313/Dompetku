import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { Switch } from '@/components/Switch';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  icon: IconName;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
};

/** Kartu toggle — Figma `Toggle · Simpan ke Catat Cepat`: r20, pad 14/16, gap 12, IconChip 40 primary. */
export function ToggleCard({ icon, title, subtitle, value, onValueChange }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <IconChip icon={icon} color={colors.primary} />
      <View style={styles.text}>
        <AppText variant="labelMedium">{title}</AppText>
        <AppText variant="caption" color="textSecondary">
          {subtitle}
        </AppText>
      </View>
      <Switch value={value} onValueChange={onValueChange} accessibilityLabel={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  text: { flex: 1 },
});
