import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import * as XLSX from 'xlsx';

import { assets, categories, goldHoldings, goldLots, importBatches, transactions } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { fromWibParts } from '@/lib/date';
import { assetsSummary } from '@/services/stats';
import { canUndo, commitImport, lastImport, undoImport, UNDO_WINDOW_MS } from '@/services/excel/commit';
import { excelSerialToEpoch, parseSheet } from '@/services/excel/parse';
import { planImport, validRowCount } from '@/services/excel/plan';
import { epochToExcelSerial, readSheetRows, templateBytes } from '@/services/excel/workbook';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

const HEADER = ['Tanggal', 'Aset', 'Kategori', 'Sub kategori', 'Catatan', 'IDR', 'Pendapatan/Pengeluaran', 'Menandai', 'Deskripsi', 'Total', 'Mata uang', 'Aset'];
const d = (day: number, h = 12, m = 0) => epochToExcelSerial(fromWibParts(2026, 10, day, h, m));
const row = (date: number, asset: string, cat: string, sub: string, note: string, idr: unknown, type: string, cur = 'IDR') =>
  [date, asset, cat, sub, note, idr, type, '', '', idr, cur, idr];

/** Workbook uji yang meniru pola file Pengelola Keuangan. */
function sampleBytes(): Uint8Array {
  const aoa = [
    HEADER,
    row(d(24, 11, 25), 'Tunai', '🚖 Transportasi', 'Kereta', 'Krl', 50000, 'Pengeluaran'),
    row(d(24, 11, 24), 'Tunai', '🚖 Transportasi', 'parkir', 'Parkir', 2000, 'Pengeluaran'),
    row(d(23), 'Bca', '💰 Gaji', '', '', 3800000, 'Pendapatan'),
    row(d(22), 'Tunai', 'Lainnya', '', 'Jual barang', 150000, 'Pendapatan'),
    row(d(21), 'BRI', 'Tunai', '', 'Tarik tunai', 200000, 'Transfer keluar'),
    row(d(20), 'Bca', 'Edit saldo', '', 'Selisih saldo', 1500000, 'Pendapatan'),
    // Emas: Rp + gram di hari sama (berpasangan), Rp tanpa gram, gram tanpa Rp
    // Jam baris gram & Rp bisa sedikit berbeda (seperti file Pengelola Keuangan)
    row(d(10, 14, 23), 'Bca', 'Emas Per Gram', '', 'Emas', 0.1, 'Transfer keluar'),
    row(d(10, 14, 22), 'Bca', 'Emas', '', 'Investasi', 500000, 'Transfer keluar'),
    row(d(9), 'Emas', 'Bca', '', 'Jual emas', 300000, 'Transfer keluar'),
    row(d(8), 'Emas Per Gram', 'Lainnya', '', '', 8, 'Pendapatan'),
    row(d(7), 'Emas', 'Lainnya', '', 'Investasi', 10000000, 'Pendapatan'),
    // Gagal
    row(d(6), 'Saham', 'Lainnya', '', 'Saham ANTM', 0, 'Pendapatan'),
    row(d(5), 'Tunai', '🍜 Makanan', '', '', '', 'Pengeluaran'),
    row(d(4), 'Tunai', '🍜 Makanan', '', '', 1000, 'Belanja'),
    row(d(3), 'Tunai', '🍜 Makanan', '', '', 1000, 'Pengeluaran', 'USD'),
    [],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}

let db: Db;
beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
});

const plan = (bytes: Uint8Array, autoMatch = true) =>
  planImport(db, parseSheet(readSheetRows(bytes)), { fileName: 'uji.xlsx', autoMatch });

describe('parseSheet', () => {
  it('tanggal serial Excel dibaca sebagai WIB', () => {
    expect(excelSerialToEpoch(epochToExcelSerial(fromWibParts(2026, 10, 24, 11, 25, 33)))).toBe(
      fromWibParts(2026, 10, 24, 11, 25, 33),
    );
  });
  it('header toleran urutan & huruf; kolom wajib hilang → error file', () => {
    expect(parseSheet([['IDR', 'tanggal', 'KATEGORI', 'aset', 'Pendapatan/Pengeluaran'], [1000, '2026-11-24 10:00', 'Lainnya', 'Tunai', 'Pengeluaran']]).rows).toHaveLength(1);
    expect(parseSheet([['Tanggal', 'Aset'], [1, 'x']]).fileError).toMatch(/Kategori, IDR, Pendapatan\/Pengeluaran/);
  });
  it('pesan error per baris', () => {
    const r = parseSheet(readSheetRows(sampleBytes()));
    expect(r.totalRows).toBe(15);
    expect(r.errors.map((e) => e.message)).toEqual([
      'Baris 13: IDR harus lebih dari 0 (tertulis 0)',
      'Baris 14: kolom IDR kosong',
      'Baris 15: jenis “Belanja” tidak dikenal',
      'Baris 16: mata uang “USD” belum didukung',
    ]);
  });
  it('header bernama properti prototipe tidak dianggap kolom', () => {
    const r = parseSheet([[...HEADER, 'constructor', '__proto__'], [...row(d(1), 'Tunai', 'Lainnya', '', '', 1000, 'Pengeluaran'), 'x', 'y']]);
    expect(r.fileError).toBeUndefined();
    expect(r.rows).toHaveLength(1);
  });
  it('nama lebih dari 40 karakter gagal; catatan dipotong 200 karakter', () => {
    const r = parseSheet([
      HEADER,
      row(d(1), 'A'.repeat(41), 'Lainnya', '', '', 1000, 'Pengeluaran'),
      row(d(2), 'Tunai', 'Lainnya', '', 'n'.repeat(250), 1000, 'Pengeluaran'),
    ]);
    expect(r.errors.map((e) => e.message)).toEqual([expect.stringMatching(/^Baris 2: nama .* lebih dari 40 karakter$/)]);
    expect(r.rows[0].note).toHaveLength(200);
  });
  it('angka teks berformat Indonesia', () => {
    const r = parseSheet([HEADER, row(d(1), 'Tunai', 'Lainnya', '', '', 'Rp 1.250.000', 'Pengeluaran')]);
    expect(r.rows[0].value).toBe(1250000);
  });
});

describe('planImport', () => {
  it('jenis, kategori bawaan, & aset baru', () => {
    const p = plan(sampleBytes());
    expect(p.counts).toEqual({ expense: 2, income: 2, transfer: 3, adjustment: 2 });
    expect(p.newAssets.map((a) => [a.name, a.type])).toEqual([
      ['Bca', 'bank'],
      ['BRI', 'bank'],
      ['Emas', 'gold'],
    ]);
    // "Lainnya" sebagai pemasukan dibuat baru (bawaan hanya Lainnya pengeluaran); "parkir" cocok ke "Parkir".
    expect(p.newCategories.map((c) => `${c.kind}:${c.name}`)).toEqual(['income:Lainnya']);
    expect(p.errors).toHaveLength(4);
  });
  it('Edit saldo & pendapatan ke aset emas → penyesuaian', () => {
    const p = plan(sampleBytes());
    const adj = p.transactions.filter((t) => t.type === 'adjustment').map((t) => [t.row, t.amount]);
    expect(adj).toEqual([[7, 1500000], [12, 10000000]]);
  });
  it('emas: pasangan Rp↔gram di hari sama, sisanya perlu dilengkapi', () => {
    const p = plan(sampleBytes());
    expect(p.goldLots.map((l) => [l.side, l.amount, l.milligrams, l.rows])).toEqual([
      ['buy', 10000000, 0, [12]],
      ['buy', 0, 8000, [11]],
      ['sell', 300000, 0, [10]],
      ['buy', 500000, 100, [8, 9]],
    ]);
    expect(p.needsCompletion).toBe(3);
    // baris gram tidak menjadi transaksi Rupiah
    expect(p.transactions.map((t) => t.row)).not.toContain(8);
    expect(p.transactions.map((t) => t.row)).not.toContain(11);
    expect(validRowCount(p)).toBe(11);
  });
  it('nominal & gram di atas batas → baris gagal', () => {
    const aoa = [
      HEADER,
      row(d(1), 'Tunai', 'Lainnya', '', '', 1e20, 'Pengeluaran'),
      row(d(2), 'Emas Per Gram', 'Lainnya', '', '', 200_000, 'Pendapatan'),
      row(d(3), 'Tunai', 'Lainnya', '', '', 1000, 'Pengeluaran'),
    ];
    const p = planImport(db, parseSheet(aoa), { fileName: 'uji.xlsx', autoMatch: true });
    expect(p.errors.map((e) => e.message)).toEqual([
      expect.stringMatching(/^Baris 2: IDR terlalu besar/),
      expect.stringMatching(/^Baris 3: jumlah gram terlalu besar/),
    ]);
    expect(p.transactions).toHaveLength(1);
  });
  it('pencocokan otomatis mati → baris dengan nama baru gagal', () => {
    const p = plan(sampleBytes(), false);
    expect(p.newAssets).toHaveLength(0);
    expect(p.errors.map((e) => e.message)).toContain('Baris 4: aset “Bca” belum ada');
    expect(p.errors.map((e) => e.message)).toContain('Baris 11: aset emas belum ada (baris gram “Emas Per Gram”)');
    // baris 5 (Lainnya sebagai pemasukan) juga gagal: kategori itu tidak ada di bawaan
    expect(p.transactions.map((t) => t.row)).toEqual([2, 3]);
  });
});

describe('commitImport & undo', () => {
  it('menulis semuanya dalam satu batch, lalu duplikat terdeteksi saat diimpor ulang', () => {
    const p = plan(sampleBytes());
    const res = commitImport(db, p, 1000);
    expect(res).toMatchObject({ transactions: 9, goldLots: 4 });
    const imported = db.select().from(transactions).where(eq(transactions.importBatchId, res.batchId)).all();
    expect(imported.every((t) => t.source === 'import' && t.dedupeHash)).toBe(true);
    const krl = imported.find((t) => t.note === 'Krl')!;
    const kereta = db.select().from(categories).where(eq(categories.id, krl.subcategoryId!)).get()!;
    expect(kereta.name).toBe('Kereta');
    // Lot berpasangan terhubung ke transaksi transfer Rp-nya
    const paired = db.select().from(goldLots).where(eq(goldLots.milligrams, 100)).get()!;
    expect(paired).toMatchObject({ amount: 500000, pricePerGram: 5000000 });
    expect(db.select().from(transactions).where(eq(transactions.id, paired.transactionId!)).get()!.note).toBe('Investasi');
    expect(db.select().from(goldHoldings).all()).toHaveLength(1);

    const again = plan(sampleBytes());
    expect(again.transactions).toHaveLength(0);
    expect(again.goldLots).toHaveLength(0);
    expect(again.duplicates).toHaveLength(11);
  });
  it('batalkan impor menghapus transaksi & lot batch itu (24 jam)', () => {
    const before = assetsSummary(db).total;
    const { batchId } = commitImport(db, plan(sampleBytes()), 1000);
    const batch = lastImport(db)!;
    expect(canUndo(batch, 1000 + UNDO_WINDOW_MS - 1)).toBe(true);
    expect(canUndo(batch, 1000 + UNDO_WINDOW_MS)).toBe(false);
    expect(undoImport(db, batchId, 2000)).toBe(9);
    expect(db.select().from(transactions).where(eq(transactions.importBatchId, batchId)).all()).toHaveLength(0);
    expect(db.select().from(goldLots).all()).toHaveLength(0);
    expect(db.select().from(importBatches).get()!.undoneAt).toBe(2000);
    expect(lastImport(db)).toBeUndefined();
    expect(assetsSummary(db).total).toBe(before);
  });
});

describe('template', () => {
  it('template bisa dibaca ulang tanpa error', () => {
    const r = parseSheet(readSheetRows(templateBytes()));
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => x.typeLabel)).toEqual(['Pengeluaran', 'Transfer keluar']);
    expect(r.rows[0].occurredAt).toBe(fromWibParts(2026, 10, 25, 12, 30));
  });
});

// File contoh berisi data DUMMY (`node scripts/make-sample-excel.mjs`).
const SAMPLE = 'assets/sample/Contoh_Dompetku.xlsx';
describe('file contoh assets/sample/Contoh_Dompetku.xlsx', () => {
  it('465 baris valid: 460 transaksi + 5 baris gram berpasangan; impor ulang = duplikat semua', () => {
    const p = plan(new Uint8Array(readFileSync(SAMPLE)));
    expect(p.totalRows).toBe(465);
    expect(p.errors).toEqual([]);
    expect(validRowCount(p)).toBe(465);
    expect(p.transactions).toHaveLength(460);
    expect(p.goldLots).toHaveLength(5);
    expect(p.needsCompletion).toBe(0);
    commitImport(db, p, 5000);
    const again = plan(new Uint8Array(readFileSync(SAMPLE)));
    expect(again.transactions).toHaveLength(0);
    expect(again.goldLots).toHaveLength(0);
    expect(again.duplicates).toHaveLength(465);
    expect(db.select().from(assets).all().map((a) => [a.name, a.type]).sort()).toEqual([
      ['E-Wallet', 'bank'],
      ['Emas', 'gold'],
      ['Rekening Bank', 'bank'],
      ['Tunai', 'cash'],
    ]);
  });
});
