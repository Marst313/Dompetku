/**
 * Rincian satu kategori di bulan terpilih (tidak ada di Figma; gaya sheet 02):
 * rincian per sub kategori (bar progres seperti baris 06) + transaksi terbaru kategori itu.
 */
import { router } from 'expo-router';
import { Fragment } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import type { IconName } from '@/components/Icon';
import { IconChip } from '@/components/IconChip';
import { TransactionCard, TransactionItem } from '@/components/TransactionItem';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { formatDayMonth, formatTime } from '@/lib/date';
import { formatNumber, formatRupiah } from '@/lib/money';
import { listTransactions, TX_LIST_TABLES, type TxListItem } from '@/repositories/transactions';
import { subcategoryBreakdown, type CategoryShare } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryColor } from '@/theme/tokens';

import { percent } from '../stats/CategoryShares';

const RECENT = 5;

type Props = {
  category: CategoryShare | null;
  from: number;
  to: number;
  periodLabel: string;
  onClose: () => void;
};

export function CategoryDetailSheet({ category, from, to, periodLabel, onClose }: Props) {
  const { categoryColors } = useTheme();
  const tint = category ? (categoryColors[category.color as CategoryColor] ?? categoryColors.slate) : '';
  return (
    <BottomSheet
      visible={!!category}
      title={category?.name ?? ''}
      subtitle={category ? `${formatRupiah(category.amount)} · ${formatNumber(category.count)} transaksi · ${periodLabel}` : undefined}
      icon={category ? <IconChip icon={category.icon as IconName} color={tint} size={48} /> : undefined}
      onClose={onClose}>
      {category && <Body key={category.categoryId} category={category} tint={tint} from={from} to={to} onClose={onClose} />}
    </BottomSheet>
  );
}

/** `Kereta · Tunai · 24 Nov, 11:25` */
function recentMeta(t: TxListItem): string {
  return [t.subcategoryName, t.assetName, `${formatDayMonth(t.occurredAt)}, ${formatTime(t.occurredAt)}`]
    .filter(Boolean)
    .join(' · ');
}

function Body({
  category,
  tint,
  from,
  to,
  onClose,
}: {
  category: CategoryShare;
  tint: string;
  from: number;
  to: number;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const id = category.categoryId;
  const subs = useDbQuery(() => subcategoryBreakdown(db, id, from, to), ['transactions', 'categories'], [id, from, to]);
  const recent = useDbQuery(
    () => listTransactions(db, { categoryId: id, from, to, limit: RECENT }),
    TX_LIST_TABLES,
    [id, from, to],
  );
  // Rincian hanya berarti bila ada sub kategori yang terpakai.
  const showSubs = subs.some((s) => s.subcategoryId !== null);
  const max = Math.max(...subs.map((s) => s.amount), 1);

  return (
    <ScrollView style={{ maxHeight: height * 0.62 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {showSubs && (
        <View style={styles.section}>
          <AppText variant="overline" color="textSecondary" style={styles.label}>
            Sub kategori
          </AppText>
          <View style={[styles.card, { borderColor: colors.border }]}>
            {subs.map((s, i) => (
              <Fragment key={s.subcategoryId ?? 'none'}>
                {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                <View
                  style={styles.row}
                  accessible
                  accessibilityLabel={`${s.name ?? 'Tanpa sub kategori'}, ${formatRupiah(s.amount)}, ${percent(s.percent)}, ${s.count} transaksi`}>
                  <View style={styles.line}>
                    <AppText
                      variant="labelMedium"
                      color={s.name ? 'textPrimary' : 'textSecondary'}
                      numberOfLines={1}
                      style={styles.shrink}>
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
        </View>
      )}

      {recent.length > 0 && (
        <View style={styles.section}>
          <AppText variant="overline" color="textSecondary" style={styles.label}>
            {category.count > RECENT ? `${RECENT} transaksi terbaru` : 'Transaksi'}
          </AppText>
          <TransactionCard>
            {recent.map((t) => (
              <TransactionItem
                key={t.id}
                item={t}
                meta={recentMeta(t)}
                onPress={() => {
                  onClose();
                  router.push({ pathname: '/transaksi/[id]', params: { id: t.id } });
                }}
              />
            ))}
          </TransactionCard>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  section: { gap: 8 },
  label: { paddingHorizontal: 4 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  divider: { height: 1 },
  row: { gap: 6, paddingVertical: 12, paddingHorizontal: 16 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
