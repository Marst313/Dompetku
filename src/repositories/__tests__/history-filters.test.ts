import { eq } from 'drizzle-orm';

import { assets, categories } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { createAsset } from '@/repositories/assets';
import { countByCategory, countByType, listTransactions } from '@/repositories/transactions';
import { categoryDailyTotals, categoryFirstAt } from '@/services/stats';
import { createTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';
import { fromWibParts } from '@/lib/date';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let bank: string;
let makanan: string;
let transport: string;
let gaji: string;
const day = (d: number, h = 12) => fromWibParts(2026, 10, d, h);

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  const root = (n: string) => db.select().from(categories).where(eq(categories.name, n)).get()!.id;
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  bank = createAsset(db, 'Bank', 'bank', 1).id;
  makanan = root('Makanan');
  transport = root('Transportasi');
  gaji = root('Gaji');
  const tx = (type: 'expense' | 'income', categoryId: string, amount: number, at: number) =>
    createTransaction(db, { type, assetId: tunai, categoryId, amount, note: '', occurredAt: at });
  tx('expense', makanan, 20_000, day(1));
  tx('expense', makanan, 30_000, day(1, 19));
  tx('expense', transport, 15_000, day(2));
  tx('income', gaji, 5_000_000, day(3));
  createTransaction(db, { type: 'transfer', assetId: bank, toAssetId: tunai, amount: 100_000, note: 'Tarik tunai', occurredAt: day(4) });
  tx('expense', makanan, 99_000, day(20)); // di luar rentang 1–10
});

describe('filter Riwayat', () => {
  const from = day(1, 0);
  const to = day(11, 0);

  it('beberapa kategori sekaligus; transfer tidak ikut bila kategori dipilih', () => {
    expect(listTransactions(db, { from, to }).length).toBe(5);
    const both = listTransactions(db, { from, to, categoryIds: [makanan, transport] });
    expect(both.map((t) => t.amount).sort((a, b) => a - b)).toEqual([15_000, 20_000, 30_000]);
    expect(listTransactions(db, { from, to, categoryIds: [] }).length).toBe(5);
    expect(listTransactions(db, { from, to, categoryIds: [gaji], type: 'expense' })).toEqual([]);
  });

  it('jumlah per jenis ikut filter kategori; jumlah per kategori', () => {
    expect(countByType(db, from, to)).toMatchObject({ all: 5, expense: 3, income: 1, transfer: 1 });
    expect(countByType(db, from, to, [makanan, gaji])).toMatchObject({ all: 3, expense: 2, income: 1, transfer: 0 });
    const byCat = countByCategory(db, from, to);
    expect(byCat.get(makanan)).toBe(2);
    expect(byCat.get(transport)).toBe(1);
    expect(byCat.size).toBe(3);
  });
});

describe('detail kategori', () => {
  it('total per hari WIB untuk satu kategori & transaksi pertamanya', () => {
    const daily = categoryDailyTotals(db, makanan, day(1, 0), day(31, 0));
    expect([...daily.entries()]).toEqual([
      ['2026-11-01', { income: 0, expense: 50_000, count: 2 }],
      ['2026-11-20', { income: 0, expense: 99_000, count: 1 }],
    ]);
    expect(categoryFirstAt(db, makanan)).toBe(day(1));
    expect(categoryFirstAt(db, 'tidak-ada')).toBeNull();
  });
});
