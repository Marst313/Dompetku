import { formatDayMonth, formatMonthShort, fromWibParts, greeting } from '@/lib/date';
import type { TxListItem } from '@/repositories/transactions';

import { groupByDay, historyCaption } from '../grouping';

const tx = (over: Partial<TxListItem>): TxListItem => ({
  id: Math.random().toString(),
  type: 'expense',
  amount: 1000,
  note: '',
  occurredAt: 0,
  categoryName: null,
  categoryIcon: null,
  categoryColor: null,
  subcategoryName: null,
  assetId: 'a-tunai',
  assetName: 'Tunai',
  toAssetId: null,
  toAssetName: null,
  ...over,
});

describe('groupByDay', () => {
  it('per hari WIB, subtotal = pemasukan − pengeluaran (transfer diabaikan)', () => {
    const groups = groupByDay([
      tx({ amount: 50_000, occurredAt: fromWibParts(2026, 10, 24, 11, 25) }),
      tx({ amount: 94_000, occurredAt: fromWibParts(2026, 10, 24, 0, 30) }),
      tx({ type: 'transfer', amount: 999, occurredAt: fromWibParts(2026, 10, 24, 0, 10) }),
      // 23 Nov 23:30 WIB = 23 Nov 16:30 UTC → hari terpisah
      tx({ type: 'income', amount: 20_000, occurredAt: fromWibParts(2026, 10, 23, 23, 30) }),
    ]);
    expect(groups.map((g) => [g.key, g.net, g.items.length])).toEqual([
      ['2026-11-24', -144_000, 3],
      ['2026-11-23', 20_000, 1],
    ]);
  });
});

describe('historyCaption', () => {
  it('format Figma', () => {
    expect(
      historyCaption({ count: 459, first: fromWibParts(2026, 8, 1), last: fromWibParts(2026, 11, 3) }),
    ).toBe('459 transaksi · Sep 2026–Des 2026');
  });
  it('satu bulan & kosong', () => {
    const d = fromWibParts(2026, 10, 2);
    expect(historyCaption({ count: 3, first: d, last: d })).toBe('3 transaksi · Nov 2026');
    expect(historyCaption({ count: 0, first: null, last: null })).toBe('Belum ada transaksi');
  });
  it('ribuan memakai titik', () => {
    const d = fromWibParts(2026, 10, 2);
    expect(historyCaption({ count: 12500, first: d, last: d })).toBe('12.500 transaksi · Nov 2026');
  });
});

describe('format tanggal tambahan', () => {
  it('tanggal pendek & bulan pendek', () => {
    expect(formatDayMonth(fromWibParts(2026, 10, 24, 1))).toBe('24 Nov');
    expect(formatMonthShort(fromWibParts(2026, 10, 24))).toBe('Nov 2026');
  });
  it('sapaan menurut jam WIB', () => {
    expect([4, 10, 11, 14, 15, 17, 18, 3].map((h) => greeting(fromWibParts(2026, 10, 24, h)))).toEqual([
      'Selamat pagi,', 'Selamat pagi,', 'Selamat siang,', 'Selamat siang,',
      'Selamat sore,', 'Selamat sore,', 'Selamat malam,', 'Selamat malam,',
    ]);
  });
});
