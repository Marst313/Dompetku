import { and, eq, isNull } from 'drizzle-orm';

import { assets, categories } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { fromWibParts } from '@/lib/date';
import { createAsset } from '@/repositories/assets';
import {
  countByType,
  getTransaction,
  historyRange,
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
} from '@/repositories/transactions';
import { assetsSummary, incomeExpense } from '@/services/stats';
import { createTransaction, TransactionValidationError, updateTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let bca: string;
let transport: string;
let kereta: string;
let sedekah: string;
let gaji: string;
const nov = (d: number, h = 12) => fromWibParts(2026, 10, d, h);
const NOV = { from: fromWibParts(2026, 10, 1), to: fromWibParts(2026, 11, 1) };

const root = (name: string) =>
  db.select().from(categories).where(and(eq(categories.name, name), isNull(categories.parentId))).get()!.id;

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  bca = createAsset(db, 'Bca').id;
  transport = root('Transportasi');
  kereta = db.select().from(categories).where(eq(categories.name, 'Kereta')).get()!.id;
  sedekah = root('Sedekah');
  gaji = root('Gaji');

  const base = { assetId: tunai, note: '' };
  createTransaction(db, { ...base, type: 'expense', categoryId: transport, subcategoryId: kereta, amount: 50_000, note: 'Krl', occurredAt: nov(24, 11) });
  createTransaction(db, { ...base, type: 'expense', categoryId: sedekah, amount: 32_000, note: 'Mie ayam', occurredAt: nov(21, 20) });
  createTransaction(db, { ...base, type: 'income', categoryId: gaji, amount: 3_800_000, occurredAt: nov(1, 9) });
  createTransaction(db, { ...base, type: 'transfer', toAssetId: bca, amount: 300_000, occurredAt: nov(10) });
  createTransaction(db, { ...base, type: 'expense', categoryId: sedekah, amount: 10_000, occurredAt: fromWibParts(2026, 9, 31, 23) });
});

describe('listTransactions', () => {
  it('urut terbaru & menyertakan nama kategori/aset', () => {
    const rows = listTransactions(db, { ...NOV });
    expect(rows.map((r) => r.note || r.type)).toEqual(['Krl', 'Mie ayam', 'transfer', 'income']);
    expect(rows[0]).toMatchObject({
      categoryName: 'Transportasi',
      subcategoryName: 'Kereta',
      categoryIcon: 'transport',
      categoryColor: 'blue',
      assetName: 'Tunai',
      toAssetName: null,
    });
    expect(rows[2]).toMatchObject({ assetName: 'Tunai', toAssetName: 'Bca', categoryName: null });
  });
  it('batas & filter jenis', () => {
    expect(listTransactions(db, { limit: 2 })).toHaveLength(2);
    expect(listTransactions(db, { ...NOV, type: 'expense' }).map((r) => r.amount)).toEqual([50_000, 32_000]);
  });
  it('cari di catatan, kategori, sub & aset (tanpa beda huruf)', () => {
    expect(listTransactions(db, { ...NOV, q: 'MIE' }).map((r) => r.note)).toEqual(['Mie ayam']);
    expect(listTransactions(db, { ...NOV, q: 'kereta' }).map((r) => r.note)).toEqual(['Krl']);
    expect(listTransactions(db, { ...NOV, q: 'bca' })).toHaveLength(1);
    expect(listTransactions(db, { ...NOV, q: '%' })).toHaveLength(0);
  });
  it('transaksi terhapus tidak tampil, lalu kembali setelah dipulihkan', () => {
    const krl = listTransactions(db, NOV)[0];
    softDeleteTransaction(db, krl.id);
    expect(listTransactions(db, NOV).map((r) => r.id)).not.toContain(krl.id);
    expect(getTransaction(db, krl.id)).toBeUndefined();
    restoreTransaction(db, krl.id);
    expect(listTransactions(db, NOV)[0].id).toBe(krl.id);
  });
});

describe('ringkasan', () => {
  it('jumlah per jenis dalam bulan', () => {
    expect(countByType(db, NOV.from, NOV.to)).toEqual({ all: 4, expense: 2, income: 1, transfer: 1, adjustment: 0 });
  });
  it('pemasukan & pengeluaran bulan ini (transfer tidak dihitung)', () => {
    expect(incomeExpense(db, NOV.from, NOV.to)).toEqual({ income: 3_800_000, expense: 82_000 });
  });
  it('total aset = jumlah saldo aset aktif', () => {
    // Tunai 3.8jt − 50rb − 32rb − 10rb − 300rb = 3.408.000; BCA +300rb → 3.708.000
    expect(assetsSummary(db)).toEqual({ total: 3_708_000, count: 2 });
  });
  it('rentang riwayat', () => {
    expect(historyRange(db)).toEqual({ count: 5, first: fromWibParts(2026, 9, 31, 23), last: nov(24, 11) });
  });
});

describe('updateTransaction', () => {
  it('mengubah kolom dan mempertahankan sumber & waktu dibuat', () => {
    const krl = listTransactions(db, NOV)[0];
    const before = getTransaction(db, krl.id)!;
    const after = updateTransaction(db, krl.id, {
      type: 'expense', assetId: bca, categoryId: transport, subcategoryId: null, amount: 55_000, note: 'Krl PP', occurredAt: nov(24, 18),
    }, 999);
    expect(after).toMatchObject({ assetId: bca, amount: 55_000, note: 'Krl PP', subcategoryId: null, createdAt: before.createdAt, source: 'manual', updatedAt: 999 });
  });
  it('validasi sama dengan tambah', () => {
    const krl = listTransactions(db, NOV)[0];
    expect(() =>
      updateTransaction(db, krl.id, { type: 'income', assetId: tunai, categoryId: transport, amount: 1, occurredAt: 1 }),
    ).toThrow(TransactionValidationError);
  });
  it('transaksi terhapus tidak bisa diubah', () => {
    const krl = listTransactions(db, NOV)[0];
    softDeleteTransaction(db, krl.id);
    expect(() =>
      updateTransaction(db, krl.id, { type: 'expense', assetId: tunai, categoryId: transport, amount: 1, occurredAt: 1 }),
    ).toThrow(/tidak ditemukan/);
  });
});
