/**
 * Seksi "Filter" Riwayat (Figma 07): judul + tombol bulan, ikon cari & rentang tanggal, keterangan periode
 * (atau kotak cari), lalu chip kategori + chip jenis beserta jumlahnya.
 */
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { CardChip } from '@/components/CardChip';
import { Icon } from '@/components/Icon';
import { SectionHeader } from '@/components/SectionHeader';
import { db } from '@/db/client';
import { useDbQuery } from '@/db/useDbQuery';
import { formatMonthShort } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import { listManagedCategories } from '@/repositories/categories';
import { countByType } from '@/repositories/transactions';
import { useTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/tokens';

import { TYPE_FILTERS, type HistoryFiltersState } from './useHistoryFilters';

export type FilterSheet = 'month' | 'range' | 'category';

type Props = { filters: HistoryFiltersState; onOpenSheet: (s: FilterSheet) => void };

export function HistoryFilters({ filters: h, onOpenSheet }: Props) {
  const { colors } = useTheme();
  const catKey = h.categoryIds.join();

  const counts = useDbQuery(() => countByType(db, h.from, h.to, h.categoryIds), ['transactions'], [h.from, h.to, catKey]);
  const catNames = useDbQuery(
    () => {
      const all = [...listManagedCategories(db, 'expense'), ...listManagedCategories(db, 'income')];
      return h.categoryIds.map((id) => all.find((c) => c.id === id)?.name).filter((n): n is string => !!n);
    },
    ['categories'],
    [catKey],
  );

  // Chip jenis tanpa transaksi disembunyikan (kecuali yang sedang dipilih).
  const visibleTypes = TYPE_FILTERS.filter((f) => f.value === 'all' || f.value === h.type || counts[f.value] > 0);
  const categoryChip =
    catNames.length === 0 ? 'Semua kategori' : catNames.length === 1 ? catNames[0] : `${formatNumber(catNames.length)} dipilih`;

  return (
    <View style={styles.section}>
      <View style={styles.padRight}>
        <SectionHeader
          title="Filter"
          action={h.range ? 'Per bulan' : formatMonthShort(h.month)}
          onAction={() => onOpenSheet('month')}
          accessory={
            <>
              <Pressable
                onPress={h.toggleSearch}
                accessibilityRole="button"
                accessibilityLabel={h.searchOpen ? 'Tutup pencarian' : 'Cari transaksi'}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
                <Icon name={h.searchOpen ? 'close' : 'search'} color={colors.textSecondary} size={20} />
              </Pressable>
              <Pressable
                onPress={() => onOpenSheet('range')}
                accessibilityRole="button"
                accessibilityLabel={h.range ? `Rentang tanggal ${h.periodLabel}, ketuk untuk mengubah` : 'Filter rentang tanggal'}
                accessibilityState={{ selected: !!h.range }}
                style={({ pressed }) => [
                  styles.iconBtn,
                  h.range && { backgroundColor: colors.primarySoft },
                  pressed && styles.pressed,
                ]}>
                <Icon name="calendar" color={h.range ? colors.primary : colors.textSecondary} size={20} />
              </Pressable>
            </>
          }
        />
      </View>

      {h.searchOpen ? (
        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Icon name="search" color={colors.textSecondary} size={18} />
          <TextInput
            value={h.query}
            onChangeText={h.setQuery}
            autoFocus
            placeholder={`Cari di ${h.periodLabel}`}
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
            Tampilkan transaksi {h.periodLabel}
          </AppText>
          {h.range && (
            <Pressable onPress={h.clearRange} accessibilityRole="button" hitSlop={8}>
              <AppText variant="captionStrong" color="primary">
                Hapus rentang
              </AppText>
            </Pressable>
          )}
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {/* Filter kategori (tidak ada di Figma) di depan agar selalu terlihat tanpa menggeser. */}
        <CardChip
          title="Kategori"
          subtitle={categoryChip}
          icon={{ name: 'other', color: h.categoryIds.length ? colors.primary : colors.textSecondary }}
          selected={h.categoryIds.length > 0}
          onPress={() => onOpenSheet('category')}
        />
        {visibleTypes.map((f) => (
          <CardChip
            key={f.value}
            accessibilityRole="radio"
            title={f.label}
            subtitle={`${formatNumber(f.value === 'all' ? counts.all : counts[f.value])} transaksi`}
            selected={h.type === f.value}
            onPress={() => h.setType(f.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Figma `Body`: pad 20 atas & kiri, 0 kanan, gap 24 antar seksi.
  section: { paddingTop: 20, paddingLeft: 20, gap: 4, marginBottom: 24 },
  padRight: { paddingRight: 20 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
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
