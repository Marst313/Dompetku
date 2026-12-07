import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  title: string;
  icon?: IconName;
  /** Teks kanan: link (bila `onAction`) atau nilai (mis. subtotal hari). */
  action?: string;
  onAction?: () => void;
  /** Elemen tambahan di kiri teks kanan (mis. tombol cari). */
  accessory?: ReactNode;
};

/**
 * Judul seksi — Figma `Section header`: tinggi 44, Heading/Section; kanan Label/Medium primary
 * (pad vertikal 12 agar area sentuh 44). Ikon opsional 18 + gap 6.
 */
export function SectionHeader({ title, icon, action, onAction, accessory }: Props) {
  const { colors } = useTheme();
  const right = action ? (
    <AppText variant="labelMedium" color="primary">
      {action}
    </AppText>
  ) : null;
  return (
    <View style={styles.row}>
      <View style={styles.title}>
        {icon && <Icon name={icon} color={colors.primary} size={18} />}
        <AppText variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.flexShrink}>
          {title}
        </AppText>
      </View>
      <View style={styles.right}>
        {accessory}
        {right &&
          (onAction ? (
            <Pressable onPress={onAction} accessibilityRole="button" style={styles.link} hitSlop={{ left: 8, right: 8 }}>
              {right}
            </Pressable>
          ) : (
            <View style={styles.link}>{right}</View>
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  flexShrink: { flexShrink: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { paddingVertical: 12 },
});
