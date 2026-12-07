/**
 * Kategori teratas — gaya baris Figma 06 `Cat · *` (10:446): tinggi 80, IconChip 44,
 * nama + nominal · bar progres 6 (relatif kategori terbesar) · jumlah transaksi + persen.
 */
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { formatNumber, formatRupiah } from '@/lib/money';
import type { CategoryShare } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

export const percent = (p: number) => `${p.toFixed(1).replace('.', ',')}%`;

type Props = {
  items: CategoryShare[];
  /** Bila ada, baris bisa diketuk (06 Kategori → sheet rincian). */
  onPress?: (c: CategoryShare) => void;
};

export function CategoryShares({ items, onPress }: Props) {
  const { colors, categoryColors } = useTheme();
  const max = Math.max(...items.map((i) => i.amount), 1);
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {items.map((c, i) => {
        const tint = categoryColors[c.color as CategoryColor] ?? categoryColors.slate;
        return (
          <Fragment key={c.categoryId}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <Pressable
              disabled={!onPress}
              onPress={() => onPress?.(c)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chip }]}
              accessible
              accessibilityRole={onPress ? 'button' : undefined}
              accessibilityLabel={`${c.name}, ${formatRupiah(c.amount)}, ${percent(c.percent)}, ${c.count} transaksi`}>
              <IconChip icon={c.icon as IconName} color={tint} size={44} />
              <View style={styles.body}>
                <View style={styles.line}>
                  <AppText variant="labelMedium" numberOfLines={1} style={styles.shrink}>
                    {c.name}
                  </AppText>
                  <AppText variant="labelMedium">{formatRupiah(c.amount)}</AppText>
                </View>
                <View style={[styles.track, { backgroundColor: colors.chip }]}>
                  <View style={[styles.fill, { width: `${(c.amount / max) * 100}%`, backgroundColor: tint }]} />
                </View>
                <View style={styles.line}>
                  <AppText variant="caption" color="textSecondary">
                    {formatNumber(c.count)} transaksi
                  </AppText>
                  <AppText variant="captionStrong" color="textSecondary">
                    {percent(c.percent)}
                  </AppText>
                </View>
              </View>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  body: { flex: 1, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
