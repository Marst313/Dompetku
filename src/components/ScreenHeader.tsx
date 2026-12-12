/**
 * Header hijau dengan App bar — Figma `Header` + `App bar` (frame 03 / 08).
 * Status bar 47pt (= inset atas iPhone acuan) → jarak 12 → App bar 44 → isi (gap 12) → pad bawah 24.
 */
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha } from '@/theme/tokens';

type Props = PropsWithChildren<{
  title: string;
  onBack?: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Tombol kanan opsional (44×44), mis. hapus. */
  right?: ReactNode;
}>;

export function ScreenHeader({ title, onBack, onLayout, right, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const chipBg = withAlpha(colors.textOnHeader, 0.16);

  return (
    <View
      onLayout={onLayout}
      style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 12 }]}>
      <View style={styles.appBar}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            hitSlop={4}
            style={({ pressed }) => [styles.iconBtn, { backgroundColor: chipBg, opacity: pressed ? 0.7 : 1 }]}>
            <Icon name="back" color={colors.textOnHeader} />
          </Pressable>
        ) : (
          <View style={styles.iconBtn} />
        )}
        <AppText variant="title" color="textOnHeader" style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </AppText>
        {right ?? <View style={styles.iconBtn} />}
      </View>
      {children}
    </View>
  );
}

/** Tombol ikon kanan App bar (44, latar putih 16% seperti tombol kembali). */
export function HeaderButton({
  icon,
  label,
  onPress,
  iconSize,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  iconSize?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconBtn,
        { backgroundColor: withAlpha(colors.textOnHeader, 0.16), opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon name={icon} color={colors.textOnHeader} size={iconSize} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12, paddingBottom: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  appBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 44 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
});
