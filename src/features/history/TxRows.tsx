/**
 * Daftar transaksi per hari sebagai baris DATAR untuk FlashList (Riwayat, detail kategori).
 * Sebelumnya satu item = satu kartu hari berisi semua transaksinya; kartu besar dibuat ulang utuh
 * saat digulir sehingga Android patah-patah. Kini tiap transaksi satu baris yang di-recycle,
 * dan "kartu" (garis, sudut r20, divider) digambar per potongan baris — tampilannya sama dengan
 * Figma `Card · Transaksi`.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/SectionHeader';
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

/** Subtotal hari (Figma: Label/Medium warna primary). */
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
      <View style={[styles.pad, !row.first && styles.dayGap]}>
        <SectionHeader title={row.title} action={row.total || undefined} />
      </View>
    );
  }
  const t = row.item;
  const item = (
    <TransactionItem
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

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 20 },
  // Figma: jarak antar grup hari 24; header seksi → kartu 4.
  dayGap: { paddingTop: 24 },
  segment: { borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
  top: { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: 4 },
  bottom: { borderBottomWidth: 1, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  divider: { height: 1 },
});
