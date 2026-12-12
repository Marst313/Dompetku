import { dayKey, formatDayHeader, formatMonthShort, formatTime, toWibParts } from '@/lib/date';
import { formatNumber } from '@/lib/money';
import type { TxListItem } from '@/repositories/transactions';

export type DayGroup = { key: string; date: number; net: number; items: TxListItem[] };

/** Kelompokkan per hari WIB (urutan masukan dipertahankan: terbaru dulu). Subtotal = pemasukan − pengeluaran. */
export function groupByDay(items: TxListItem[]): DayGroup[] {
  const groups: DayGroup[] = [];
  let current: DayGroup | null = null;
  for (const t of items) {
    const key = dayKey(t.occurredAt);
    if (!current || current.key !== key) {
      current = { key, date: t.occurredAt, net: 0, items: [] };
      groups.push(current);
    }
    current.items.push(t);
    if (t.type === 'income') current.net += t.amount;
    else if (t.type === 'expense') current.net -= t.amount;
  }
  return groups;
}

/** Keterangan header Riwayat: `459 transaksi · Sep 2025–Nov 2026`. */
export function historyCaption(h: { count: number; first: number | null; last: number | null }): string {
  if (!h.count || h.first === null || h.last === null) return 'Belum ada transaksi';
  const a = formatMonthShort(h.first);
  const b = formatMonthShort(h.last);
  return `${formatNumber(h.count)} transaksi · ${a === b ? a : `${a}–${b}`}`;
}

/**
 * Meta baris Riwayat: `Transportasi › Kereta · Tunai · 11:25`.
 * Bila judul baris sudah nama sub kategori (tanpa catatan), sub tidak ditulis dua kali: `Transportasi · Tunai · 11:25`.
 */
export function historyMeta(t: TxListItem): string {
  const time = formatTime(t.occurredAt);
  if (t.type === 'transfer') return `${t.assetName} → ${t.toAssetName ?? '—'} · ${time}`;
  const showSub = t.subcategoryName && t.note;
  const cat = t.categoryName ? (showSub ? `${t.categoryName} › ${t.subcategoryName}` : t.categoryName) : 'Edit saldo';
  return `${cat} · ${t.assetName} · ${time}`;
}

/** Judul hari untuk riwayat lintas tahun: tahun ditulis bila bukan tahun ini (`Selasa, 30 Des 2025`). */
export function dayTitleWithYear(now: number): (date: number) => string {
  const thisYear = toWibParts(now).year;
  return (date) => {
    const y = toWibParts(date).year;
    return y === thisYear ? formatDayHeader(date) : `${formatDayHeader(date)} ${y}`;
  };
}
