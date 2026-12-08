/**
 * Daftar transaksi per hari sebagai baris DATAR (Riwayat, detail kategori, detail aset).
 * - Baris ringkas (±58dp, IconChip 36) agar muat lebih banyak per layar, tetap ≥ 48dp untuk sentuhan.
 * - "Kartu" (garis, sudut r20, divider) digambar per potongan baris — tampilannya tetap seperti
 *   Figma `Card · Transaksi`.
 * - `TxRowsList` me-render SEMUA baris sekaligus saat layar dibuka (tidak ada baris yang dibuat saat
 *   menggulir → tidak patah-patah di Android). Hanya bila barisnya sangat banyak (mis. rentang
 *   bertahun-tahun) dipakai FlashList agar pembukaan layar tidak membeku.
 */
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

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
        {onDelete ? <SwipeToDelete onDelete={() => onDelete(t)}>{item}</SwipeToDelete> : item}
      </View>
    </View>
  );
}

/** Di atas batas ini baris divirtualisasi (FlashList) agar layar tidak membeku saat dibuka. */
const RENDER_ALL_LIMIT = 400;

type ListProps = {
  rows: TxRow[];
  header: ReactElement;
  empty?: ReactElement;
  /** Tinggi ruang kosong setelah baris terakhir. */
  footerHeight: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  meta?: (t: TxListItem) => string;
  onDelete?: (t: TxListItem) => void;
  keyboardAware?: boolean;
};

export function TxRowsList({ rows, header, empty, footerHeight, onScroll, meta, onDelete, keyboardAware }: ListProps) {
  const { colors } = useTheme();
  const footer = <View style={{ height: footerHeight }} />;
  const scrollProps = {
    style: styles.flex,
    onScroll,
    scrollEventThrottle: 32,
    ...(keyboardAware ? { keyboardShouldPersistTaps: 'handled' as const, keyboardDismissMode: 'on-drag' as const } : {}),
  };

  if (rows.length > RENDER_ALL_LIMIT) {
    return (
      <FlashList<TxRow>
        {...scrollProps}
        contentContainerStyle={{ backgroundColor: colors.canvas }}
        data={rows}
        keyExtractor={(r) => r.key}
        getItemType={txRowType}
        renderItem={({ item }) => <TxRowView row={item} meta={meta} onDelete={onDelete} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        drawDistance={2000}
      />
    );
  }

  return (
    <ScrollView {...scrollProps} contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}>
      {header}
      {rows.length === 0
        ? empty
        : rows.map((r) => <TxRowView key={r.key} row={r} meta={meta} onDelete={onDelete} />)}
      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  pad: { paddingHorizontal: 20 },
  // Header hari ringkas: tinggi 36, jarak antar hari 16.
  day: { height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayTitle: { flexShrink: 1 },
  dayGap: { marginTop: 16 },
  segment: { borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
  top: { borderTopWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  bottom: { borderBottomWidth: 1, borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  divider: { height: 1 },
});
