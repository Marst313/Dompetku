/**
 * Ekspor Excel (§8.7) — sheet `Transaksi` 12 kolom (§6.1, urut terbaru) + sheet `Ringkasan`
 * (total per kategori & per bulan). Format dibuat agar bisa diimpor ulang (round-trip):
 * - transfer → `Transfer keluar`, Kategori = aset tujuan
 * - penyesuaian → Kategori `Edit saldo` (Pendapatan bila +, Pengeluaran bila −)
 * - emas (§15.1): baris Rupiah = transaksinya; gram ditulis sebagai baris aset `Emas Per Gram`
 *   (beli = Pendapatan · `Lainnya`, jual = Transfer keluar · aset penerima), seperti file asal.
 */
import { and, asc, eq, gte, isNull, lt, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import * as XLSX from 'xlsx';

import { assets, categories, goldLots, transactions } from '@/db/schema';
import type { Db } from '@/db/types';
import { toWibParts } from '@/lib/date';
import { joinEmojiName } from '@/lib/emoji';

import {
  ADJUSTMENT_CATEGORY,
  EXCEL_COLUMNS,
  FLAG_VALUE,
  GOLD_BUY_CATEGORY,
  GOLD_GRAM_NAME,
  TYPE_LABELS,
} from './format';
import { epochToExcelSerial } from './workbook';

export type ExportOptions = {
  /** Rentang [from, to); kosong = semua. */
  from?: number;
  to?: number;
  includeTransfers: boolean;
};

type Row = { occurredAt: number; cells: unknown[]; transferLike: boolean };

const src = alias(assets, 'src');
const dst = alias(assets, 'dst');
const cat = alias(categories, 'cat');
const sub = alias(categories, 'sub');

function inRange(col: typeof transactions.occurredAt | typeof goldLots.occurredAt, o: Pick<ExportOptions, 'from' | 'to'>): SQL[] {
  const w: SQL[] = [];
  if (o.from !== undefined) w.push(gte(col, o.from));
  if (o.to !== undefined) w.push(lt(col, o.to));
  return w;
}

/** Excel hanya menyimpan sampai detik. */
const serial = (ms: number) => epochToExcelSerial(Math.floor(ms / 1000) * 1000);

const line = (
  at: number,
  asset: string,
  category: string,
  subcategory: string,
  note: string,
  value: number,
  type: string,
  flagged: boolean,
  description: string,
) => [serial(at), asset, category, subcategory, note, value, type, flagged ? FLAG_VALUE : '', description, value, 'IDR', value];

/** Semua baris ekspor (belum difilter transfer), urut terbaru dulu. */
function collectRows(db: Db, o: Pick<ExportOptions, 'from' | 'to'>): Row[] {
  const txs = db
    .select({
      type: transactions.type,
      amount: transactions.amount,
      note: transactions.note,
      description: transactions.description,
      flagged: transactions.flagged,
      occurredAt: transactions.occurredAt,
      createdAt: transactions.createdAt,
      asset: src.name,
      toAsset: dst.name,
      catName: cat.name,
      catEmoji: cat.emoji,
      subName: sub.name,
    })
    .from(transactions)
    .innerJoin(src, eq(src.id, transactions.assetId))
    .leftJoin(dst, eq(dst.id, transactions.toAssetId))
    .leftJoin(cat, eq(cat.id, transactions.categoryId))
    .leftJoin(sub, eq(sub.id, transactions.subcategoryId))
    .where(and(isNull(transactions.deletedAt), ...inRange(transactions.occurredAt, o)))
    .orderBy(asc(transactions.occurredAt), asc(transactions.createdAt))
    .all();

  const rows: Row[] = txs.map((t) => {
    switch (t.type) {
      case 'transfer':
        return {
          occurredAt: t.occurredAt,
          transferLike: true,
          cells: line(t.occurredAt, t.asset, t.toAsset ?? '', '', t.note, t.amount, TYPE_LABELS.transfer, t.flagged, t.description),
        };
      case 'adjustment':
        return {
          occurredAt: t.occurredAt,
          transferLike: false,
          cells: line(
            t.occurredAt,
            t.asset,
            ADJUSTMENT_CATEGORY,
            '',
            t.note,
            Math.abs(t.amount),
            t.amount >= 0 ? TYPE_LABELS.income : TYPE_LABELS.expense,
            t.flagged,
            t.description,
          ),
        };
      default:
        return {
          occurredAt: t.occurredAt,
          transferLike: false,
          cells: line(
            t.occurredAt,
            t.asset,
            t.catName ? joinEmojiName(t.catEmoji ?? '', t.catName) : '',
            t.subName ?? '',
            t.note,
            t.amount,
            TYPE_LABELS[t.type],
            t.flagged,
            t.description,
          ),
        };
    }
  });

  // Baris gram emas (lot yang gramnya diketahui, termasuk koreksi).
  const lots = db
    .select({
      side: goldLots.side,
      milligrams: goldLots.milligrams,
      note: goldLots.note,
      occurredAt: goldLots.occurredAt,
      counter: dst.name,
    })
    .from(goldLots)
    .innerJoin(src, eq(src.id, goldLots.assetId))
    .leftJoin(transactions, eq(transactions.id, goldLots.transactionId))
    .leftJoin(dst, eq(dst.id, transactions.toAssetId))
    .where(and(isNull(goldLots.deletedAt), isNull(src.deletedAt), ...inRange(goldLots.occurredAt, o)))
    .all()
    .filter((l) => l.milligrams > 0);
  for (const l of lots) {
    const grams = l.milligrams / 1000;
    const buy = l.side === 'buy';
    rows.push({
      occurredAt: l.occurredAt,
      transferLike: true,
      cells: line(
        l.occurredAt,
        GOLD_GRAM_NAME,
        buy ? GOLD_BUY_CATEGORY : (l.counter ?? GOLD_BUY_CATEGORY),
        '',
        l.note,
        grams,
        buy ? TYPE_LABELS.income : TYPE_LABELS.transfer,
        false,
        '',
      ),
    });
  }
  // Stabil: urutan asli dipertahankan untuk waktu yang sama; lalu dibalik → terbaru dulu.
  return rows.map((r, i) => ({ r, i })).sort((a, b) => a.r.occurredAt - b.r.occurredAt || a.i - b.i).map((x) => x.r).reverse();
}

export type ExportPreview = {
  /** Baris yang akan ditulis dengan opsi sekarang. */
  rows: number;
  /** Baris transfer antar aset (termasuk baris gram emas). */
  transfers: number;
  /** Contoh catatan transfer ("mis. Tarik tunai"). */
  transferExample: string | null;
  first: number | null;
  last: number | null;
};

export function exportPreview(db: Db, o: ExportOptions): ExportPreview {
  const all = collectRows(db, o);
  const kept = o.includeTransfers ? all : all.filter((r) => !r.transferLike);
  const transfers = all.filter((r) => r.transferLike);
  const notes = transfers.map((r) => String(r.cells[4])).filter(Boolean);
  // Catatan transfer yang paling sering (lebih mewakili).
  const freq = new Map<string, number>();
  notes.forEach((n) => freq.set(n, (freq.get(n) ?? 0) + 1));
  const example = [...freq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    rows: kept.length,
    transfers: transfers.length,
    transferExample: example,
    first: kept.length ? kept[kept.length - 1].occurredAt : null,
    last: kept.length ? kept[0].occurredAt : null,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Sheet Ringkasan: per kategori (pengeluaran & pemasukan) lalu per bulan. Transfer/penyesuaian tidak dihitung. */
function summaryAoa(db: Db, o: ExportOptions): { aoa: unknown[][]; money: [number, number][] } {
  const txs = db
    .select({ type: transactions.type, amount: transactions.amount, occurredAt: transactions.occurredAt, cat: cat.name, emoji: cat.emoji })
    .from(transactions)
    .leftJoin(cat, eq(cat.id, transactions.categoryId))
    .where(and(isNull(transactions.deletedAt), ...inRange(transactions.occurredAt, o)))
    .all()
    .filter((t) => t.type === 'expense' || t.type === 'income');

  const byCat = new Map<string, { type: string; name: string; total: number; n: number }>();
  const byMonth = new Map<string, { income: number; expense: number }>();
  for (const t of txs) {
    const name = t.cat ? joinEmojiName(t.emoji ?? '', t.cat) : '—';
    const key = `${t.type}|${name}`;
    const c = byCat.get(key) ?? { type: t.type === 'expense' ? TYPE_LABELS.expense : TYPE_LABELS.income, name, total: 0, n: 0 };
    c.total += t.amount;
    c.n += 1;
    byCat.set(key, c);
    const p = toWibParts(t.occurredAt);
    const mk = `${p.year}-${pad(p.month + 1)}`;
    const m = byMonth.get(mk) ?? { income: 0, expense: 0 };
    m[t.type as 'income' | 'expense'] += t.amount;
    byMonth.set(mk, m);
  }
  const cats = [...byCat.values()].sort((a, b) => a.type.localeCompare(b.type) || b.total - a.total);
  const months = [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const aoa: unknown[][] = [
    ['Total per kategori'],
    ['Jenis', 'Kategori', 'Total', 'Transaksi'],
    ...cats.map((c) => [c.type, c.name, c.total, c.n]),
    [],
    ['Total per bulan'],
    ['Bulan', 'Pemasukan', 'Pengeluaran', 'Selisih'],
    ...months.map(([k, m]) => [k, m.income, m.expense, m.income - m.expense]),
  ];
  const money: [number, number][] = [];
  cats.forEach((_, i) => money.push([2 + i, 2]));
  const monthStart = 2 + cats.length + 3;
  months.forEach((_, i) => [1, 2, 3].forEach((c) => money.push([monthStart + i, c])));
  return { aoa, money };
}

export function exportWorkbook(db: Db, o: ExportOptions): Uint8Array {
  const rows = collectRows(db, o).filter((r) => o.includeTransfers || !r.transferLike);
  const aoa: unknown[][] = [[...EXCEL_COLUMNS], ...rows.map((r) => r.cells)];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  for (let r = 1; r < aoa.length; r++) {
    const date = ws[XLSX.utils.encode_cell({ r, c: 0 })];
    if (date) date.z = 'yyyy-mm-dd hh:mm:ss';
    const isGram = aoa[r][1] === GOLD_GRAM_NAME;
    for (const c of [5, 9, 11]) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell) cell.z = isGram ? '0.###' : '#,##0';
    }
  }
  ws['!cols'] = [20, 12, 22, 16, 24, 12, 22, 10, 16, 12, 10, 12].map((wch) => ({ wch }));

  const summary = summaryAoa(db, o);
  const sum = XLSX.utils.aoa_to_sheet(summary.aoa);
  for (const [r, c] of summary.money) {
    const cell = sum[XLSX.utils.encode_cell({ r, c })];
    if (cell) cell.z = '#,##0';
  }
  sum['!cols'] = [14, 26, 16, 14].map((wch) => ({ wch }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');
  XLSX.utils.book_append_sheet(wb, sum, 'Ringkasan');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}

/** `Dompetku_2026-12-04.xlsx` */
export function exportFileName(now: number, prefix = 'Dompetku'): string {
  const p = toWibParts(now);
  return `${prefix}_${p.year}-${pad(p.month + 1)}-${pad(p.day)}.xlsx`;
}
