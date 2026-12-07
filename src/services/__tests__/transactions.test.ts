import { and, eq, isNull } from 'drizzle-orm';

import { assets, categories, quickTemplates, transactions } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { assetBalance, createAsset } from '@/repositories/assets';
import { createTransaction, TransactionValidationError, type NewTransactionInput } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let bca: string;
let makanan: string;
let makan: string;
let bensin: string;
let gaji: string;

const root = (name: string, kind: 'expense' | 'income') =>
  db
    .select()
    .from(categories)
    .where(and(eq(categories.name, name), eq(categories.kind, kind), isNull(categories.parentId)))
    .get()!.id;
const child = (parentId: string, name: string) =>
  db.select().from(categories).where(and(eq(categories.parentId, parentId), eq(categories.name, name))).get()!.id;

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  bca = createAsset(db, 'Bca', undefined, 2).id;
  makanan = root('Makanan', 'expense');
  makan = child(makanan, 'Makan');
  bensin = child(root('Transportasi', 'expense'), 'Bensin');
  gaji = root('Gaji', 'income');
});

const expense = (over: Partial<NewTransactionInput> = {}): NewTransactionInput => ({
  type: 'expense',
  assetId: tunai,
  categoryId: makanan,
  subcategoryId: makan,
  amount: 45000,
  note: 'Makan siang',
  occurredAt: 1_700_000_000_000,
  ...over,
});

const expectError = (fn: () => unknown, field: string, message: RegExp) => {
  try {
    fn();
    throw new Error('seharusnya gagal');
  } catch (e) {
    expect(e).toBeInstanceOf(TransactionValidationError);
    expect((e as TransactionValidationError).field).toBe(field);
    expect((e as Error).message).toMatch(message);
  }
};

describe('ensureDefaults', () => {
  it('mengisi kategori & Tunai sekali saja', () => {
    expect(ensureDefaults(db, 5)).toEqual({ categories: 0, assets: 0 });
    const cats = db.select().from(categories).all();
    expect(cats.filter((c) => !c.parentId && c.kind === 'expense')).toHaveLength(11);
    const transport = cats.find((c) => c.name === 'Transportasi')!;
    expect([transport.shortName, transport.icon, transport.color]).toEqual(['Transport', 'transport', 'blue']);
    expect(cats.find((c) => c.name === 'Bensin')!.icon).toBe('transport');
  });
});

describe('createTransaction — valid', () => {
  it('pengeluaran tersimpan dengan semua kolom', () => {
    const tx = createTransaction(db, expense(), 10);
    const saved = db.select().from(transactions).where(eq(transactions.id, tx.id)).get()!;
    expect(saved).toMatchObject({
      type: 'expense',
      assetId: tunai,
      categoryId: makanan,
      subcategoryId: makan,
      amount: 45000,
      note: 'Makan siang',
      source: 'manual',
      toAssetId: null,
    });
  });
  it('pemasukan dengan kategori pemasukan', () => {
    expect(createTransaction(db, expense({ type: 'income', categoryId: gaji, subcategoryId: null })).type).toBe(
      'income',
    );
  });
  it('transfer membuang kategori', () => {
    const tx = createTransaction(db, expense({ type: 'transfer', toAssetId: bca }));
    expect([tx.toAssetId, tx.categoryId, tx.subcategoryId]).toEqual([bca, null, null]);
  });
  it('catatan di-trim', () => {
    expect(createTransaction(db, expense({ note: '  Krl  ' })).note).toBe('Krl');
  });
});

describe('createTransaction — validasi §8.2', () => {
  it('nominal harus > 0 dan bulat', () => {
    expectError(() => createTransaction(db, expense({ amount: 0 })), 'amount', /lebih dari Rp0/);
    expectError(() => createTransaction(db, expense({ amount: 10.5 })), 'amount', /bulat/);
  });
  it('kategori wajib & jenisnya harus cocok', () => {
    expectError(() => createTransaction(db, expense({ categoryId: null })), 'categoryId', /Pilih kategori/);
    expectError(
      () => createTransaction(db, expense({ type: 'income', subcategoryId: null })),
      'categoryId',
      /kategori pemasukan/,
    );
  });
  it('sub kategori harus anak dari kategori', () => {
    expectError(() => createTransaction(db, expense({ subcategoryId: bensin })), 'subcategoryId', /bukan bagian/);
  });
  it('kategori tidak boleh berupa sub kategori', () => {
    expectError(() => createTransaction(db, expense({ categoryId: makan, subcategoryId: null })), 'categoryId', /tidak ditemukan/);
  });
  it('transfer: tujuan wajib & berbeda', () => {
    expectError(() => createTransaction(db, expense({ type: 'transfer' })), 'toAssetId', /aset tujuan/i);
    expectError(() => createTransaction(db, expense({ type: 'transfer', toAssetId: tunai })), 'toAssetId', /berbeda/);
  });
  it('aset harus ada', () => {
    expectError(() => createTransaction(db, expense({ assetId: 'tidak-ada' })), 'assetId', /tidak ditemukan/);
  });
  it('gagal validasi tidak menulis apa pun', () => {
    try {
      createTransaction(db, expense({ subcategoryId: bensin, saveAsQuickTemplate: true }));
    } catch {}
    expect(db.select().from(transactions).all()).toHaveLength(0);
    expect(db.select().from(quickTemplates).all()).toHaveLength(0);
  });
});

describe('saldo aset §8.1', () => {
  it('income − expense ± transfer', () => {
    createTransaction(db, expense({ type: 'income', categoryId: gaji, subcategoryId: null, amount: 1_000_000 }));
    createTransaction(db, expense({ amount: 45_000 }));
    createTransaction(db, expense({ type: 'transfer', toAssetId: bca, amount: 300_000 }));
    expect(assetBalance(db, tunai)).toBe(655_000);
    expect(assetBalance(db, bca)).toBe(300_000);
  });
  it('transaksi terhapus (soft delete) tidak dihitung', () => {
    const t = createTransaction(db, expense({ amount: 10_000 }));
    db.update(transactions).set({ deletedAt: 5 }).where(eq(transactions.id, t.id)).run();
    expect(assetBalance(db, tunai)).toBe(0);
  });
  it('saldo boleh negatif', () => {
    createTransaction(db, expense({ amount: 12_000 }));
    expect(assetBalance(db, tunai)).toBe(-12_000);
  });
});

describe('Simpan ke Catat Cepat §8.3', () => {
  it('membuat template lalu memperbarui yang sama', () => {
    createTransaction(db, expense({ saveAsQuickTemplate: true, amount: 20_000 }), 100);
    createTransaction(db, expense({ saveAsQuickTemplate: true, amount: 24_000, note: 'makan siang' }), 200);
    const rows = db.select().from(quickTemplates).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: 'Makan siang', defaultAmount: 24_000, useCount: 2, lastUsedAt: 200 });
  });
  it('label jatuh ke sub kategori bila catatan kosong', () => {
    createTransaction(db, expense({ saveAsQuickTemplate: true, note: '' }));
    expect(db.select().from(quickTemplates).get()!.label).toBe('Makan');
  });
  it('tanpa toggle tidak membuat template', () => {
    createTransaction(db, expense());
    expect(db.select().from(quickTemplates).all()).toHaveLength(0);
  });
});
