/**
 * 07 Riwayat — Figma frame 16:460 (Light) / 16:706 (Dark).
 * Filter bulan + chip jenis, daftar per hari dengan subtotal, geser untuk hapus (Urungkan 5 detik).
 * Tidak ada di Figma: pencarian (F5), filter rentang tanggal (ikon kalender) dan filter kategori
 * (chip "Kategori", bisa banyak), ringkasan masuk/keluar + donat per kategori di periode terpilih.
 * Daftar = FlashList + infinite scroll per 50 transaksi (hari utuh) agar layar cepat dibuka dan mulus digulir.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BrandHeader } from '@/components/BrandHeader';
import { EmptyState } from '@/components/EmptyState';
import { HeaderScreen } from '@/components/HeaderScreen';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { DonutCard } from '@/features/categories/DonutCard';
import { RangeSheet } from '@/features/export/RangeSheet';
import { CategoryFilterSheet } from '@/features/history/CategoryFilterSheet';
import { groupByDay, historyCaption } from '@/features/history/grouping';
import { HistoryFilters, type FilterSheet } from '@/features/history/HistoryFilters';
import { MonthPickerSheet } from '@/features/history/MonthPickerSheet';
import { buildTxRows, TxRowsList } from '@/features/history/TxRows';
import { useDeleteTransaction } from '@/features/history/useDeleteTransaction';
import { useHistoryFilters } from '@/features/history/useHistoryFilters';
import { usePagedTransactions } from '@/features/history/usePagedTransactions';
import { RemindersSheet, useReminderCount } from '@/features/home/RemindersSheet';
import { SummaryCard } from '@/features/stats/SummaryCard';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { historyRange } from '@/repositories/transactions';
import { categoryBreakdown, incomeExpense } from '@/services/stats';

type Sheet = FilterSheet | 'reminders' | null;

export default function RiwayatScreen() {
  const statusBar = useHeaderStatusBar();
  const deleteTransaction = useDeleteTransaction();
  const reminderCount = useReminderCount();
  const h = useHistoryFilters();
  const [sheet, setSheet] = useState<Sheet>(null);
  const closeSheet = () => setSheet(null);

  const { from, to, q, categoryIds } = h;
  const type = h.type === 'all' ? undefined : h.type;
  const catKey = categoryIds.join();

  const { items, hasMore, loadMore } = usePagedTransactions({ from, to, type, q, categoryIds });
  const rows = useMemo(() => buildTxRows(groupByDay(items)), [items]);
  const history = useDbQuery(() => historyRange(db), ['transactions'], []);
  // Ringkasan periode (ikut rentang & filter kategori): total masuk/keluar + donat per kategori.
  const totals = useDbQuery(() => incomeExpense(db, from, to, categoryIds), ['transactions'], [from, to, catKey]);
  const donutKind = h.type === 'income' ? 'income' : 'expense';
  const shares = useDbQuery(
    () => categoryBreakdown(db, from, to, donutKind, categoryIds),
    ['transactions', 'categories'],
    [from, to, donutKind, catKey],
  );

  const header = (
    <>
      <BrandHeader
        caption={historyCaption(history)}
        title="Riwayat Transaksi"
        onBell={() => setSheet('reminders')}
        hasReminder={reminderCount > 0}
        onLayout={statusBar.onHeaderLayout}
      />
      <HistoryFilters filters={h} onOpenSheet={setSheet} />
      {(totals.income > 0 || totals.expense > 0) && (
        <View style={styles.summary}>
          <SummaryCard income={totals.income} expense={totals.expense} />
          {shares.length > 0 && (
            <DonutCard items={shares} legendTitle={donutKind === 'income' ? 'Pemasukan terbesar' : 'Pengeluaran terbesar'} />
          )}
        </View>
      )}
    </>
  );

  const empty = (
    <View style={styles.empty}>
      {h.isFiltered ? (
        <EmptyState
          icon="search"
          title="Tidak ada yang cocok"
          message={`Tidak ada transaksi${q ? ` “${q}”` : ''} dengan filter ini di ${h.periodLabel}.`}
          actionLabel="Hapus semua filter"
          onAction={h.clearAll}
        />
      ) : (
        <EmptyState
          icon="list"
          title="Belum ada transaksi"
          message={`Tidak ada transaksi di ${h.periodLabel}.`}
          actionLabel="Catat transaksi"
          onAction={() => router.push('/transaksi/baru')}
        />
      )}
    </View>
  );

  return (
    <HeaderScreen statusBar={statusBar}>
      <TxRowsList
        rows={rows}
        header={header}
        empty={empty}
        onScroll={statusBar.onScroll}
        onDelete={(t) => deleteTransaction(t.id)}
        onLoadMore={loadMore}
        hasMore={hasMore}
        keyboardAware
      />

      <MonthPickerSheet visible={sheet === 'month'} value={h.month} onChange={h.setMonth} onClose={closeSheet} />
      <RangeSheet
        visible={sheet === 'range'}
        from={from}
        to={to}
        subtitle="Tampilkan transaksi di antara dua tanggal"
        onSubmit={(f, t) => {
          h.applyRange({ from: f, to: t });
          closeSheet();
        }}
        onClear={
          h.range
            ? () => {
                h.clearRange();
                closeSheet();
              }
            : undefined
        }
        onClose={closeSheet}
      />
      <CategoryFilterSheet
        visible={sheet === 'category'}
        selected={categoryIds}
        from={from}
        to={to}
        onApply={(ids) => {
          h.applyCategories(ids);
          closeSheet();
        }}
        onClose={closeSheet}
      />
      <RemindersSheet visible={sheet === 'reminders'} onClose={closeSheet} />
    </HeaderScreen>
  );
}

const styles = StyleSheet.create({
  summary: { paddingHorizontal: 20, gap: 12, marginBottom: 24 },
  empty: { paddingHorizontal: 20 },
});
