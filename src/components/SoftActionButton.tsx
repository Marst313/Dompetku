/** Tombol aksi lembut (latar primary-soft, ikon + label primary) — baris aksi di detail aset & emas. */
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { icon: IconName; label: string; onPress: () => void; iconSize?: number };

export function SoftActionButton({ icon, label, onPress, iconSize = 20 }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, { backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} color={colors.primary} size={iconSize} />
      <AppText variant="labelMedium" color="primary" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
