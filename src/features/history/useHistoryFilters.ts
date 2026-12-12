import { useState } from 'react';

import type { TransactionType } from '@/db/schema';
import { formatDateRange, formatMonthYear, periodRange, startOfMonth } from '@/lib/date';

/** Chip jenis di Riwayat ('adjustment' tidak punya chip sendiri; tampil di "Semua"). */
export type TypeFilter = 'all' | Exclude<TransactionType, 'adjustment'>;

export const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Transfer' },
];

/**
 * State filter Riwayat: bulan ATAU rentang tanggal, kategori (bisa banyak), jenis, dan pencarian.
 * Mengganti periode/kategori me-reset chip jenis ke "Semua" (jumlah per jenis ikut berubah).
 */
export function useHistoryFilters() {
  const [month, setMonthState] = useState(() => startOfMonth(Date.now()));
  /** Rentang tanggal [from, to) — bila diisi, menggantikan filter bulan. */
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [type, setType] = useState<TypeFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const { from, to } = range ?? periodRange('month', month);
  const q = searchOpen ? query.trim() : '';

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  return {
    month,
    range,
    from,
    to,
    categoryIds,
    type,
    searchOpen,
    query,
    q,
    periodLabel: range ? formatDateRange(range.from, range.to) : formatMonthYear(month),
    /** Ada filter selain bulan aktif (untuk pesan kosong "Tidak ada yang cocok"). */
    isFiltered: !!(q || range || categoryIds.length || type !== 'all'),

    setType,
    setQuery,
    toggleSearch: () => (searchOpen ? closeSearch() : setSearchOpen(true)),
    setMonth: (m: number) => {
      setMonthState(m);
      setRange(null);
      setType('all');
    },
    applyRange: (r: { from: number; to: number }) => {
      setRange(r);
      setType('all');
    },
    clearRange: () => setRange(null),
    applyCategories: (ids: string[]) => {
      setCategoryIds(ids);
      setType('all');
    },
    clearAll: () => {
      setRange(null);
      setCategoryIds([]);
      setType('all');
      closeSearch();
    },
  };
}

export type HistoryFiltersState = ReturnType<typeof useHistoryFilters>;
