import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { withAlpha } from '@/theme/tokens';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `compact` = tab Statistik (Figma 9:243): pad 3, gap 2, segmen r11, Caption/Strong. */
  size?: 'regular' | 'compact';
};

/** Segmented control di atas header hijau — Figma `Seg track` (r14, pad 4, gap 4; segmen 40, r10). */
export function SegmentedControl<T extends string>({ options, value, onChange, size = 'regular' }: Props<T>) {
  const compact = size === 'compact';
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View
        accessibilityRole="tablist"
        style={[styles.track, compact && styles.trackCompact, { backgroundColor: withAlpha(colors.textOnHeader, 0.16) }]}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(o.value)}
              style={[styles.segment, compact && styles.segmentCompact, active && { backgroundColor: colors.card }]}>
              <AppText variant={compact ? 'captionStrong' : 'labelMedium'} color={active ? 'textPrimary' : 'textOnHeader'} numberOfLines={1}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20 },
  track: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14 },
  segment: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  trackCompact: { gap: 2, padding: 3 },
  segmentCompact: { borderRadius: 11 },
});
