/**
 * 07 Riwayat — Figma frame 16:460 (Light) / 16:706 (Dark).
 * Filter bulan + chip jenis, daftar per hari dengan subtotal, geser untuk hapus (Urungkan 5 detik).
 * Tidak ada di Figma: pencarian (F5), filter rentang tanggal (ikon kalender) dan filter kategori
 * (chip "Kategori", bisa banyak), ringkasan masuk/keluar + donat per kategori di periode terpilih.
 * Semua baris dirender saat layar dibuka (TxRowsList) agar menggulir tidak patah-patah di Android.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BrandHeader } from '@/components/BrandHeader';
import { CardChip } from '@/components/CardChip';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { SectionHeader } from '@/components/SectionHeader';
import { useSnackbar } from '@/components/Snackbar';
import { db } from '@/db/client';
import type { TransactionType } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { RangeSheet } from '@/features/export/RangeSheet';
import { CategoryFilterSheet } from '@/features/history/CategoryFilterSheet';
import { groupByDay, historyCaption } from '@/features/history/grouping';
import { MonthPickerSheet } from '@/features/history/MonthPickerSheet';
import { buildTxRows, TxRowsList } from '@/features/history/TxRows';
import { DonutCard } from '@/features/categories/DonutCard';
import { SummaryCard } from '@/features/stats/SummaryCard';
import { RemindersSheet, useReminderCount } from '@/features/home/RemindersSheet';
import { formatDateRange, formatMonthShort, formatMonthYear, periodRange, startOfMonth } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import { listManagedCategories } from '@/repositories/categories';
import {
  countByType,
  historyRange,
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
  TX_LIST_TABLES,
  type TxListItem,
} from '@/repositories/transactions';
import { categoryBreakdown, incomeExpense } from '@/services/stats';
import { useTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/tokens';

type Filter = 'all' | Exclude<TransactionType, 'adjustment'>;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Transfer' },
];

const BODY_BOTTOM = 36;

type Sheet = 'month' | 'range' | 'category' | 'reminders' | null;

export default function RiwayatScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const reminderCount = useReminderCount();

  const [month, setMonth] = useState(() => startOfMonth(Date.now()));
  /** Rentang tanggal [from, to) — bila diisi, menggantikan filter bulan. */
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);

  const { from, to } = range ?? periodRange('month', month);
  const periodLabel = range ? formatDateRange(range.from, range.to) : formatMonthYear(month);
  const q = searchOpen ? query.trim() : '';
  const type = filter === 'all' ? undefined : filter;
  const catKey = categoryIds.join();

  const items = useDbQuery(
    () => listTransactions(db, { from, to, type, q, categoryIds }),
    TX_LIST_TABLES,
    [from, to, type, q, catKey],
  );
  const counts = useDbQuery(() => countByType(db, from, to, categoryIds), ['transactions'], [from, to, catKey]);
  const history = useDbQuery(() => historyRange(db), ['transactions'], []);
  const catNames = useDbQuery(
    () => {
      const all = [...listManagedCategories(db, 'expense'), ...listManagedCategories(db, 'income')];
      return categoryIds.map((id) => all.find((c) => c.id === id)?.name).filter((n): n is string => !!n);
    },
    ['categories'],
    [catKey],
  );
  const rows = useMemo(() => buildTxRows(groupByDay(items)), [items]);
  // Ringkasan periode (ikut rentang & filter kategori): total masuk/keluar + donat per kategori.
  const totals = useDbQuery(() => incomeExpense(db, from, to, categoryIds), ['transactions'], [from, to, catKey]);
  const donutKind = filter === 'income' ? 'income' : 'expense';
  const shares = useDbQuery(
    () => categoryBreakdown(db, from, to, donutKind, categoryIds),
    ['transactions', 'categories'],
    [from, to, donutKind, catKey],
  );

  const visibleFilters = FILTERS.filter((f) => f.value === 'all' || f.value === filter || counts[f.value] > 0);
  const categoryChip =
    catNames.length === 0 ? 'Semua kategori' : catNames.length === 1 ? catNames[0] : `${formatNumber(catNames.length)} dipilih`;

  const onDelete = (t: TxListItem) => {
    softDeleteTransaction(db, t.id);
    showSnackbar({ message: 'Transaksi dihapus', actionLabel: 'Urungkan', onAction: () => restoreTransaction(db, t.id) });
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };
  const clearFilters = () => {
    setRange(null);
    setCategoryIds([]);
    setFilter('all');
    closeSearch();
  };

  const header = (
    <>
      <BrandHeader
        caption={historyCaption(history)}
        title="Riwayat Transaksi"
        onBell={() => setSheet('reminders')}
        hasReminder={reminderCount > 0}
        onLayout={statusBar.onHeaderLayout}
      />
      <View style={styles.filterSection}>
        <View style={styles.padRight}>
          <SectionHeader
            title="Filter"
            action={range ? 'Per bulan' : formatMonthShort(month)}
            onAction={() => setSheet('month')}
            accessory={
              <>
                <Pressable
                  onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
                  accessibilityRole="button"
                  accessibilityLabel={searchOpen ? 'Tutup pencarian' : 'Cari transaksi'}
                  style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}>
                  <Icon name={searchOpen ? 'close' : 'search'} color={colors.textSecondary} size={20} />
                </Pressable>
                <Pressable
                  onPress={() => setSheet('range')}
                  accessibilityRole="button"
                  accessibilityLabel={range ? `Rentang tanggal ${periodLabel}, ketuk untuk mengubah` : 'Filter rentang tanggal'}
                  accessibilityState={{ selected: !!range }}
                  style={({ pressed }) => [
                    styles.iconBtn,
                    range && { backgroundColor: colors.primarySoft },
                    pressed && { opacity: 0.6 },
                  ]}>
                  <Icon name="calendar" color={range ? colors.primary : colors.textSecondary} size={20} />
                </Pressable>
              </>
            }
          />
        </View>
        {searchOpen ? (
          <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Icon name="search" color={colors.textSecondary} size={18} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder={`Cari di ${periodLabel}`}
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              selectionColor={colors.primary}
              accessibilityLabel="Cari transaksi"
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>
        ) : (
          <View style={styles.captionRow}>
            <AppText variant="caption" color="textSecondary" style={styles.flex}>
              Tampilkan transaksi {periodLabel}
            </AppText>
            {range && (
              <Pressable onPress={() => setRange(null)} accessibilityRole="button" hitSlop={8}>
                <AppText variant="captionStrong" color="primary">
                  Hapus rentang
                </AppText>
              </Pressable>
            )}
          </View>
        )}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}>
          {/* Filter kategori (tidak ada di Figma) di depan agar selalu terlihat tanpa menggeser. */}
          <CardChip
            title="Kategori"
            subtitle={categoryChip}
            icon={{ name: 'other', color: categoryIds.length ? colors.primary : colors.textSecondary }}
            selected={categoryIds.length > 0}
            onPress={() => setSheet('category')}
          />
          {visibleFilters.map((f) => (
            <CardChip
              key={f.value}
              accessibilityRole="radio"
              title={f.label}
              subtitle={`${formatNumber(f.value === 'all' ? counts.all : counts[f.value])} transaksi`}
              selected={filter === f.value}
              onPress={() => setFilter(f.value)}
            />
          ))}
        </ScrollView>
      </View>
      {(totals.income > 0 || totals.expense > 0) && (
        <View style={styles.summary}>
          <SummaryCard income={totals.income} expense={totals.expense} />
          {shares.length > 0 && (
            <DonutCard
              items={shares}
              legendTitle={donutKind === 'income' ? 'Pemasukan terbesar' : 'Pengeluaran terbesar'}
            />
          )}
        </View>
      )}
    </>
  );

  const filtered = !!(q || range || categoryIds.length || filter !== 'all');
  const empty = (
    <View style={styles.empty}>
      {filtered ? (
        <EmptyState
          icon="search"
          title="Tidak ada yang cocok"
          message={`Tidak ada transaksi${q ? ` “${q}”` : ''} dengan filter ini di ${periodLabel}.`}
          actionLabel="Hapus semua filter"
          onAction={clearFilters}
        />
      ) : (
        <EmptyState
          icon="list"
          title="Belum ada transaksi"
          message={`Tidak ada transaksi di ${periodLabel}.`}
          actionLabel="Catat transaksi"
          onAction={() => router.push('/transaksi/baru')}
        />
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      {statusBar.style && <StatusBar style={statusBar.style} />}
      <View style={[styles.overscroll, { backgroundColor: colors.header }]} />
      <TxRowsList
        rows={rows}
        header={header}
        empty={empty}
        footerHeight={BODY_BOTTOM}
        onScroll={statusBar.onScroll}
        onDelete={onDelete}
        keyboardAware
      />

      <MonthPickerSheet
        visible={sheet === 'month'}
        value={month}
        onChange={(m) => {
          setMonth(m);
          setRange(null);
          setFilter('all');
        }}
        onClose={() => setSheet(null)}
      />
      <RangeSheet
        visible={sheet === 'range'}
        from={from}
        to={to}
        subtitle="Tampilkan transaksi di antara dua tanggal"
        onSubmit={(f, t) => {
          setRange({ from: f, to: t });
          setFilter('all');
          setSheet(null);
        }}
        onClear={
          range
            ? () => {
                setRange(null);
                setSheet(null);
              }
            : undefined
        }
        onClose={() => setSheet(null)}
      />
      <CategoryFilterSheet
        visible={sheet === 'category'}
        selected={categoryIds}
        from={from}
        to={to}
        onApply={(ids) => {
          setCategoryIds(ids);
          setFilter('all');
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <RemindersSheet visible={sheet === 'reminders'} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  flex: { flex: 1 },
  // Figma `Body`: pad 20 atas & kiri, 0 kanan, gap 24 antar seksi.
  filterSection: { paddingTop: 20, paddingLeft: 20, gap: 4, marginBottom: 24 },
  padRight: { paddingRight: 20 },
  summary: { paddingHorizontal: 20, gap: 12, marginBottom: 24 },
  empty: { paddingHorizontal: 20 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 20 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    marginRight: 20,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: typography.labelRegular.fontFamily,
    fontSize: typography.labelRegular.fontSize,
    paddingVertical: 0,
  },
  chipsScroll: { marginBottom: -12, marginLeft: -20 },
  chips: { gap: 10, paddingTop: 8, paddingLeft: 20, paddingRight: 20, paddingBottom: 12 },
});
