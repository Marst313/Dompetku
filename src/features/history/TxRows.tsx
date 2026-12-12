/**
 * Daftar transaksi per hari sebagai baris DATAR (Riwayat, detail kategori, detail aset).
 * - Baris ringkas (±52dp, IconChip 32) agar muat lebih banyak per layar, tetap ≥ 48dp untuk sentuhan.
 * - "Kartu" (garis, sudut r14, divider) digambar per potongan baris — tampilannya tetap seperti
 *   Figma `Card · Transaksi`, hanya lebih rapat.
 * - `TxRowsList` = FlashList (virtualisasi: hanya baris yang terlihat yang dirender) + infinite scroll:
 *   halaman berikutnya dimuat saat mendekati akhir daftar (`onEndReached`, lihat `usePagedTransactions`).
 */
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { AppText } from '@/components/AppText';
import { TransactionItem } from '@/components/TransactionItem';
import { formatDayHeader } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import type { TxListItem } from '@/repositories/transactions';
import { useTheme } from '@/theme/ThemeProvider';

import type { DayGroup } from './grouping';
import { historyMeta } from './grouping';
import { SwipeToDelete } from './SwipeToDelete';

export type TxRow =
  | { kind: 'day'; key: string; title: string; total: string; first: boolean }
  | { kind: 'tx'; key: string; item: TxListItem; first: boolean; last: boolean };

/** Subtotal hari: pemasukan − pengeluaran. */
const dayTotal = (net: number) => (net === 0 ? 'Rp0' : formatRupiah(net, { sign: 'always' }));

export function buildTxRows(
  groups: DayGroup[],
  opts: { dayTitle?: (date: number) => string; total?: (g: DayGroup) => string } = {},
): TxRow[] {
  const rows: TxRow[] = [];
  groups.forEach((g, gi) => {
    rows.push({
      kind: 'day',
      key: `d-${g.key}`,
      title: (opts.dayTitle ?? formatDayHeader)(g.date),
      total: opts.total ? opts.total(g) : dayTotal(g.net),
      first: gi === 0,
    });
    g.items.forEach((item, i) =>
      rows.push({ kind: 'tx', key: item.id, item, first: i === 0, last: i === g.items.length - 1 }),
    );
  });
  return rows;
}

export const txRowType = (r: TxRow) => r.kind;

type RowProps = {
  row: TxRow;
  meta?: (t: TxListItem) => string;
  /** Bila ada, baris bisa digeser untuk dihapus. */
  onDelete?: (t: TxListItem) => void;
};

export function TxRowView({ row, meta = historyMeta, onDelete }: RowProps) {
  const { colors } = useTheme();
  if (row.kind === 'day') {
    return (
      <View style={[styles.pad, styles.day, !row.first && styles.dayGap]} accessibilityRole="header">
        <AppText variant="labelMedium" numberOfLines={1} style={styles.dayTitle}>
          {row.title}
        </AppText>
        {row.total ? (
          <AppText variant="labelMedium" color="primary">
            {row.total}
          </AppText>
        ) : null}
      </View>
    );
  }
  const t = row.item;
  const item = (
    <TransactionItem
      compact
      item={t}
      meta={meta(t)}
      onPress={() => router.push({ pathname: '/transaksi/[id]', params: { id: t.id } })}
    />
  );
  return (
    <View style={styles.pad}>
      <View
        style={[
          styles.segment,
          { backgroundColor: colors.card, borderColor: colors.border },
          row.first && styles.top,
          row.last && styles.bottom,
        ]}>
        {!row.first && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
        {/* key: sel FlashList didaur ulang → status geser (terbuka) tidak boleh terbawa ke transaksi lain. */}
        {onDelete ? (
          <SwipeToDelete key={t.id} onDelete={() => onDelete(t)}>
            {item}
          </SwipeToDelete>
        ) : (
          item
        )}
      </View>
    </View>
  );
}

/** Ruang kosong setelah baris terakhir (di atas Bottom Nav / tepi layar). */
export const LIST_BOTTOM_GAP = 36;

type ListProps = {
  rows: TxRow[];
  header: ReactElement;
  empty?: ReactElement;
  /** Tinggi ruang kosong setelah baris terakhir. */
  footerHeight?: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  meta?: (t: TxListItem) => string;
  onDelete?: (t: TxListItem) => void;
  keyboardAware?: boolean;
  /** Infinite scroll: dipanggil saat mendekati akhir daftar. */
  onLoadMore?: () => void;
  /** Masih ada halaman berikutnya (indikator kecil di bawah daftar). */
  hasMore?: boolean;
};

export function TxRowsList({
  rows,
  header,
  empty,
  footerHeight = LIST_BOTTOM_GAP,
  onScroll,
  meta,
  onDelete,
  keyboardAware,
  onLoadMore,
  hasMore = false,
}: ListProps) {
  const { colors } = useTheme();
  return (
    <FlashList<TxRow>
      style={styles.flex}
      contentContainerStyle={{ backgroundColor: colors.canvas }}
      data={rows}
      keyExtractor={(r) => r.key}
      getItemType={txRowType}
      renderItem={({ item }) => <TxRowView row={item} meta={meta} onDelete={onDelete} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        <View style={[styles.footer, { height: footerHeight }]}>
          {hasMore && <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Memuat transaksi lainnya" />}
        </View>
      }
      onEndReached={hasMore ? onLoadMore : undefined}
      onEndReachedThreshold={0.5}
      onScroll={onScroll}
      scrollEventThrottle={32}
      keyboardShouldPersistTaps={keyboardAware ? 'handled' : undefined}
      keyboardDismissMode={keyboardAware ? 'on-drag' : undefined}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: 20 },
  // Header hari ringkas: tinggi 32, jarak antar hari 12.
  day: { height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayTitle: { flexShrink: 1 },
  dayGap: { marginTop: 12 },
  segment: { borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
  top: { borderTopWidth: 1, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  bottom: { borderBottomWidth: 1, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  divider: { height: 1 },
  // Indikator di bagian atas ruang kosong bawah.
  footer: { alignItems: 'center', paddingTop: 12 },
});
