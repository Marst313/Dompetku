/** Rincian per sub kategori (gaya baris 06: nama + nominal, bar progres 6, transaksi + persen). */
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatNumber, formatRupiah } from '@/lib/money';
import type { SubcategoryShare } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';

import { percent } from '../stats/CategoryShares';

export function SubcategoryShares({ items, tint }: { items: SubcategoryShare[]; tint: string }) {
  const { colors } = useTheme();
  const max = Math.max(...items.map((s) => s.amount), 1);
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {items.map((s, i) => (
        <Fragment key={s.subcategoryId ?? 'none'}>
          {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <View
            style={styles.row}
            accessible
            accessibilityLabel={`${s.name ?? 'Tanpa sub kategori'}, ${formatRupiah(s.amount)}, ${percent(s.percent)}, ${s.count} transaksi`}>
            <View style={styles.line}>
              <AppText variant="labelMedium" color={s.name ? 'textPrimary' : 'textSecondary'} numberOfLines={1} style={styles.shrink}>
                {s.name ?? 'Tanpa sub kategori'}
              </AppText>
              <AppText variant="labelMedium">{formatRupiah(s.amount)}</AppText>
            </View>
            <View style={[styles.track, { backgroundColor: colors.chip }]}>
              <View style={[styles.fill, { width: `${(s.amount / max) * 100}%`, backgroundColor: tint }]} />
            </View>
            <View style={styles.line}>
              <AppText variant="caption" color="textSecondary">
                {formatNumber(s.count)} transaksi
              </AppText>
              <AppText variant="captionStrong" color="textSecondary">
                {percent(s.percent)}
              </AppText>
            </View>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { gap: 6, paddingVertical: 12, paddingHorizontal: 16 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
