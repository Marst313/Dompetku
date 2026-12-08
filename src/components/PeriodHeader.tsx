/**
 * Header tab bergaya Figma 04/06 (9:222, 10:382): status bar → 14 → [judul · pill periode] (44, pad atas 4)
 * → 14 → segmented control → pad 20, sudut bawah 28.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha } from '@/theme/tokens';

type Segments<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'regular' | 'compact';
};

type Props<T extends string> = {
  title: string;
  /** Segmented control di bawah judul (Statistik, Kategori). */
  segments?: Segments<T>;
  pill: string;
  /** Ikon kiri pill (default kalender). */
  pillIcon?: IconName;
  /** null = pill tidak bisa diketuk → tanpa panah bawah. */
  onPill: (() => void) | null;
  /** Panah bawah di pill (pemilih periode). */
  pillChevron?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Isi tambahan di bawah judul (mis. Total Aset). */
  children?: ReactNode;
  /** Tombol kembali di kiri judul (halaman turunan, mis. detail kategori). */
  onBack?: () => void;
};

export function PeriodHeader<T extends string>({
  title,
  segments,
  pill,
  pillIcon = 'calendar',
  onPill,
  pillChevron = true,
  onLayout,
  children,
  onBack,
}: Props<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View onLayout={onLayout} style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 14 }]}>
      <View style={styles.row}>
        <View style={styles.titleRow}>
          {onBack && (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              hitSlop={4}
              style={({ pressed }) => [
                styles.back,
                { backgroundColor: withAlpha(colors.textOnHeader, 0.16), opacity: pressed ? 0.7 : 1 },
              ]}>
              <Icon name="back" color={colors.textOnHeader} />
            </Pressable>
          )}
          <AppText variant="title" color="textOnHeader" accessibilityRole="header" numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
        </View>
        <Pressable
          onPress={onPill ?? undefined}
          disabled={!onPill}
          accessibilityRole="button"
          accessibilityLabel={pillChevron ? `Periode ${pill}${onPill ? ', ketuk untuk mengganti' : ''}` : pill}
          style={({ pressed }) => [
            styles.pill,
            { backgroundColor: withAlpha(colors.textOnHeader, 0.16), opacity: pressed ? 0.7 : 1 },
          ]}>
          <Icon name={pillIcon} color={colors.textOnHeader} size={16} />
          <AppText variant="labelMedium" color="textOnHeader" numberOfLines={1}>
            {pill}
          </AppText>
          {onPill && pillChevron && <Icon name="chevronDown" color={colors.textOnHeader} />}
        </Pressable>
      </View>
      {segments && <SegmentedControl {...segments} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 14, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  row: {
    height: 44,
    paddingTop: 4,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, marginRight: 12 },
  title: { flexShrink: 1 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    flexShrink: 1,
  },
});
