import { eq } from 'drizzle-orm';

import { assets, categories } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { historyMeta } from '@/features/history/grouping';
import { dayKey, fromWibParts } from '@/lib/date';
import { createAsset, txEffectOn } from '@/repositories/assets';
import {
  countTransactions,
  listTransactions,
  listTransactionsPage,
  noteSuggestions,
  softDeleteTransaction,
  type TxListItem,
} from '@/repositories/transactions';
import { createTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let bank: string;
let makanan: string;
const at = (d: number, h = 12, m = 0) => fromWibParts(2026, 10, d, h, m);

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  bank = createAsset(db, 'Bank', 'bank', 1).id;
  makanan = db.select().from(categories).where(eq(categories.name, 'Makanan')).get()!.id;
});

const expense = (note: string, occurredAt: number, amount = 1000) =>
  createTransaction(db, { type: 'expense', assetId: tunai, categoryId: makanan, amount, note, occurredAt });

describe('listTransactionsPage (infinite scroll)', () => {
  beforeEach(() => {
    // 10 hari × 3 transaksi = 30 transaksi, terbaru 10 Nov.
    for (let d = 1; d <= 10; d++) for (let h = 9; h <= 11; h++) expense(`d${d}h${h}`, at(d, h));
  });

  it('memuat minimal N transaksi dan dibulatkan ke hari utuh', () => {
    const page = listTransactionsPage(db, {}, 4);
    // 4 terbaru jatuh di 10 Nov (3) + 9 Nov (1) → seluruh 9 Nov ikut.
    expect(page.items).toHaveLength(6);
    expect(new Set(page.items.map((t) => dayKey(t.occurredAt)))).toEqual(new Set(['2026-11-10', '2026-11-09']));
    expect(page.hasMore).toBe(true);
  });

  it('urutan & isi sama dengan daftar penuh; halaman terakhir tanpa hasMore', () => {
    const all = listTransactions(db);
    const page = listTransactionsPage(db, {}, 9);
    expect(page.items.map((t) => t.id)).toEqual(all.slice(0, 9).map((t) => t.id));
    const last = listTransactionsPage(db, {}, 30);
    expect(last.items.map((t) => t.id)).toEqual(all.map((t) => t.id));
    expect(last.hasMore).toBe(false);
    expect(listTransactionsPage(db, {}, 100)).toEqual({ items: all, hasMore: false });
  });

  it('filter ikut berlaku (rentang, aset, pencarian)', () => {
    const range = { from: at(3, 0), to: at(6, 0) };
    const page = listTransactionsPage(db, range, 50);
    expect(page.items).toHaveLength(9);
    expect(page.hasMore).toBe(false);
    // Halaman di dalam rentang tidak pernah keluar dari `from`.
    expect(listTransactionsPage(db, range, 2).items.every((t) => t.occurredAt >= range.from)).toBe(true);
    expect(listTransactionsPage(db, { q: 'd7h' }, 50).items).toHaveLength(3);
    expect(listTransactionsPage(db, { assetId: bank }, 50)).toEqual({ items: [], hasMore: false });
  });

  it('countTransactions = panjang daftar penuh untuk filter yang sama', () => {
    for (const f of [{}, { q: 'd1' }, { from: at(5, 0), to: at(8, 0) }, { assetId: tunai }, { categoryId: makanan }]) {
      expect(countTransactions(db, f)).toBe(listTransactions(db, f).length);
    }
  });
});

describe('noteSuggestions', () => {
  it('catatan berbeda (abaikan huruf), yang diawali teks dulu, lalu paling sering', () => {
    expense('Kopi susu', at(1));
    expense('kopi susu', at(2));
    expense('Kopi susu', at(3));
    expense('Es kopi', at(4));
    expense('Es kopi', at(5));
    expense('Kopi hitam', at(6));
    expense('Nasi goreng', at(7));
    expect(noteSuggestions(db, { q: 'kopi', type: 'expense' })).toEqual(['Kopi susu', 'Kopi hitam', 'Es kopi']);
  });

  it('tanpa teks: paling sering & terbaru; jenis lain & terhapus tidak ikut', () => {
    expense('Makan siang', at(1));
    expense('Makan siang', at(2));
    const gone = expense('Rahasia', at(3));
    softDeleteTransaction(db, gone.id);
    expense('Parkir', at(4));
    createTransaction(db, { type: 'transfer', assetId: tunai, toAssetId: bank, amount: 1, note: 'Setor', occurredAt: at(5) });
    expect(noteSuggestions(db, { type: 'expense' })).toEqual(['Makan siang', 'Parkir']);
    expect(noteSuggestions(db, { type: 'transfer' })).toEqual(['Setor']);
  });

  it('teks yang sama persis tidak disarankan; % dan _ dicari apa adanya', () => {
    expense('Diskon 50%', at(1));
    expense('Diskon 50 ribu', at(2));
    expense('a_b', at(3));
    expense('axb', at(4));
    expect(noteSuggestions(db, { q: '50%' })).toEqual(['Diskon 50%']);
    expect(noteSuggestions(db, { q: 'diskon 50%' })).toEqual([]);
    expect(noteSuggestions(db, { q: 'a_' })).toEqual(['a_b']);
  });

  it('dibatasi `limit`', () => {
    for (let i = 0; i < 10; i++) expense(`Catatan ${i}`, at(1, i));
    expect(noteSuggestions(db, { q: 'catatan', limit: 6 })).toHaveLength(6);
  });
});

describe('historyMeta & txEffectOn', () => {
  const item = (over: Partial<TxListItem>): TxListItem => ({
    id: 'x',
    type: 'expense',
    amount: 1000,
    note: '',
    occurredAt: at(1, 11, 25),
    categoryName: 'Transportasi',
    categoryIcon: null,
    categoryColor: null,
    subcategoryName: 'Kereta',
    assetId: 'a',
    assetName: 'Tunai',
    toAssetId: null,
    toAssetName: null,
    ...over,
  });

  it('sub kategori tidak ditulis dua kali bila sudah jadi judul', () => {
    expect(historyMeta(item({ note: 'Krl' }))).toBe('Transportasi › Kereta · Tunai · 11:25');
    expect(historyMeta(item({}))).toBe('Transportasi · Tunai · 11:25');
    expect(historyMeta(item({ type: 'transfer', toAssetName: 'Bank' }))).toBe('Tunai → Bank · 11:25');
  });

  it('pengaruh saldo per aset', () => {
    const t = { amount: 100, assetId: 'a', toAssetId: null };
    expect(txEffectOn('a', { ...t, type: 'expense' })).toBe(-100);
    expect(txEffectOn('a', { ...t, type: 'income' })).toBe(100);
    expect(txEffectOn('b', { ...t, type: 'income' })).toBe(0);
    expect(txEffectOn('a', { ...t, type: 'adjustment', amount: -50 })).toBe(-50);
    expect(txEffectOn('a', { ...t, type: 'transfer', toAssetId: 'b' })).toBe(-100);
    expect(txEffectOn('b', { ...t, type: 'transfer', toAssetId: 'b' })).toBe(100);
  });
});
