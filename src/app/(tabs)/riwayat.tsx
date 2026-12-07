/**
 * 07 Riwayat — Figma frame 16:460 (Light) / 16:706 (Dark).
 * Filter bulan + chip jenis, daftar per hari dengan subtotal, geser untuk hapus (Urungkan 5 detik).
 * Pencarian (ikon cari) tidak ada di Figma — ditambahkan sesuai spesifikasi F5.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BrandHeader } from '@/components/BrandHeader';
import { CardChip } from '@/components/CardChip';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { SectionHeader } from '@/components/SectionHeader';
import { useSnackbar } from '@/components/Snackbar';
import { TransactionCard, TransactionItem } from '@/components/TransactionItem';
import { db } from '@/db/client';
import type { TransactionType } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { historyMeta } from '@/features/history/grouping';
import { MonthPickerSheet } from '@/features/history/MonthPickerSheet';
import { SwipeToDelete } from '@/features/history/SwipeToDelete';
import { groupByDay, historyCaption, type DayGroup } from '@/features/history/grouping';
import { RemindersSheet, useReminderCount } from '@/features/home/RemindersSheet';
import { formatDayHeader, formatMonthShort, formatMonthYear, periodRange, startOfMonth } from '@/lib/date';
import { formatNumber, formatRupiah } from '@/lib/money';
import { useHeaderStatusBar } from '@/lib/useHeaderStatusBar';
import {
  countByType,
  historyRange,
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
  TX_LIST_TABLES,
  type TxListItem,
} from '@/repositories/transactions';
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

/** Subtotal hari (Figma: Label/Medium warna primary). */
const dayTotal = (net: number) => (net === 0 ? 'Rp0' : formatRupiah(net, { sign: 'always' }));

export default function RiwayatScreen() {
  const { colors } = useTheme();
  const statusBar = useHeaderStatusBar();
  const showSnackbar = useSnackbar();
  const reminderCount = useReminderCount();

  const [month, setMonth] = useState(() => startOfMonth(Date.now()));
  const [filter, setFilter] = useState<Filter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [monthOpen, setMonthOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);

  const { from, to } = periodRange('month', month);
  const q = searchOpen ? query.trim() : '';
  const type = filter === 'all' ? undefined : filter;

  const items = useDbQuery(() => listTransactions(db, { from, to, type, q }), TX_LIST_TABLES, [from, to, type, q]);
  const counts = useDbQuery(() => countByType(db, from, to), ['transactions'], [from, to]);
  const history = useDbQuery(() => historyRange(db), ['transactions'], []);
  const groups = useMemo(() => groupByDay(items), [items]);

  const visibleFilters = FILTERS.filter((f) => f.value === 'all' || f.value === filter || counts[f.value] > 0);

  const onDelete = (t: TxListItem) => {
    softDeleteTransaction(db, t.id);
    showSnackbar({ message: 'Transaksi dihapus', actionLabel: 'Urungkan', onAction: () => restoreTransaction(db, t.id) });
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  const header = (
    <>
      <BrandHeader
        caption={historyCaption(history)}
        title="Riwayat Transaksi"
        onBell={() => setRemindersOpen(true)}
        hasReminder={reminderCount > 0}
        onLayout={statusBar.onHeaderLayout}
      />
      <View style={styles.filterSection}>
        <View style={styles.padRight}>
          <SectionHeader
            title="Filter"
            action={formatMonthShort(month)}
            onAction={() => setMonthOpen(true)}
            accessory={
              <Pressable
                onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
                accessibilityRole="button"
                accessibilityLabel={searchOpen ? 'Tutup pencarian' : 'Cari transaksi'}
                style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}>
                <Icon name={searchOpen ? 'close' : 'search'} color={colors.textSecondary} size={20} />
              </Pressable>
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
              placeholder={`Cari di ${formatMonthYear(month)}`}
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              selectionColor={colors.primary}
              accessibilityLabel="Cari transaksi"
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>
        ) : (
          <AppText variant="caption" color="textSecondary">
            Tampilkan transaksi {formatMonthYear(month)}
          </AppText>
        )}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}>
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
    </>
  );

  const renderGroup = ({ item: g }: { item: DayGroup }) => (
    <View style={[styles.group, styles.padRight]}>
      <SectionHeader title={formatDayHeader(g.date)} action={dayTotal(g.net)} />
      <TransactionCard>
        {g.items.map((t) => (
          <SwipeToDelete key={t.id} onDelete={() => onDelete(t)}>
            <TransactionItem
              item={t}
              meta={historyMeta(t)}
              onPress={() => router.push({ pathname: '/transaksi/[id]', params: { id: t.id } })}
            />
          </SwipeToDelete>
        ))}
      </TransactionCard>
    </View>
  );

  const empty = (
    <View style={[styles.group, styles.padRight]}>
      {q ? (
        <EmptyState
          icon="search"
          title="Tidak ada yang cocok"
          message={`Tidak ada transaksi “${q}” di ${formatMonthYear(month)}.`}
          actionLabel="Hapus pencarian"
          onAction={closeSearch}
        />
      ) : (
        <EmptyState
          icon="list"
          title="Belum ada transaksi"
          message={`Tidak ada transaksi di ${formatMonthYear(month)}.`}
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
      <FlatList
        style={styles.root}
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        data={groups}
        keyExtractor={(g) => g.key}
        renderItem={renderGroup}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={<View style={{ height: BODY_BOTTOM }} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        onScroll={statusBar.onScroll}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={6}
        windowSize={7}
      />

      <MonthPickerSheet
        visible={monthOpen}
        value={month}
        onChange={(m) => {
          setMonth(m);
          setFilter('all');
        }}
        onClose={() => setMonthOpen(false)}
      />
      <RemindersSheet visible={remindersOpen} onClose={() => setRemindersOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overscroll: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  content: { flexGrow: 1 },
  // Figma `Body`: pad 20 atas & kiri, 0 kanan, gap 24 antar seksi.
  filterSection: { paddingTop: 20, paddingLeft: 20, gap: 4, marginBottom: 24 },
  group: { paddingLeft: 20, gap: 4 },
  separator: { height: 24 },
  padRight: { paddingRight: 20 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
