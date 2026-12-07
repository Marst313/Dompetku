import { and, eq, isNull } from 'drizzle-orm';

import { assets, categories, quickTemplates, transactions } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import {
  deleteQuickTemplate,
  getQuickTemplate,
  listQuickTemplates,
  renameQuickTemplate,
  restoreQuickTemplate,
  templateHistory,
} from '@/repositories/quickTemplates';
import { saveQuickEntry, undoQuickEntry } from '@/services/quickEntry';
import { createTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let transport: string;
let bensin: string;

const id = (name: string) => db.select().from(categories).where(eq(categories.name, name)).get()!.id;

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  transport = db.select().from(categories).where(and(eq(categories.name, 'Transportasi'), isNull(categories.parentId))).get()!.id;
  bensin = id('Bensin');
  const base = { type: 'expense' as const, assetId: tunai, categoryId: transport, subcategoryId: bensin, note: 'Bensin' };
  // Riwayat: 20rb ×3, 24rb ×1 (terakhir), template dibuat dari transaksi pertama
  createTransaction(db, { ...base, amount: 20_000, occurredAt: 1, saveAsQuickTemplate: true }, 1);
  createTransaction(db, { ...base, amount: 20_000, occurredAt: 2 }, 2);
  createTransaction(db, { ...base, amount: 20_000, occurredAt: 3 }, 3);
  createTransaction(db, { ...base, amount: 24_000, occurredAt: 4 }, 4);
  // Transaksi lain yang TIDAK cocok (catatan beda)
  createTransaction(db, { ...base, amount: 99_000, note: 'Bensin motor', occurredAt: 5 }, 5);
});

const template = () => db.select().from(quickTemplates).get()!;

describe('templateHistory', () => {
  it('terakhir, paling sering, dan saran nominal', () => {
    expect(templateHistory(db, template())).toEqual({
      last: 24_000,
      frequent: { amount: 20_000, count: 3 },
      suggestions: [20_000, 24_000],
    });
  });
});

describe('saveQuickEntry', () => {
  it('membuat transaksi source=quick & memperbarui template', () => {
    const before = template();
    const res = saveQuickEntry(db, before, 22_000, 100, 100);
    expect(res.transaction).toMatchObject({ source: 'quick', amount: 22_000, note: 'Bensin', subcategoryId: bensin });
    expect(template()).toMatchObject({ defaultAmount: 22_000, useCount: before.useCount + 1, lastUsedAt: 100 });
    expect(templateHistory(db, template()).last).toBe(22_000);
  });
  it('Urungkan menghapus transaksi & mengembalikan statistik template', () => {
    const before = template();
    const res = saveQuickEntry(db, before, 22_000, 100, 100);
    undoQuickEntry(db, before.id, res, 200);
    expect(db.select().from(transactions).where(eq(transactions.id, res.transaction.id)).get()!.deletedAt).toBe(200);
    expect(template()).toMatchObject({
      defaultAmount: before.defaultAmount,
      useCount: before.useCount,
      lastUsedAt: before.lastUsedAt,
    });
  });
  it('nominal tidak valid tidak menulis apa pun', () => {
    const before = template();
    expect(() => saveQuickEntry(db, before, 0, 100)).toThrow(/lebih dari Rp0/);
    expect(template().useCount).toBe(before.useCount);
  });
});

describe('kelola template', () => {
  it('ganti nama, hapus, pulihkan', () => {
    const t = template();
    expect(renameQuickTemplate(db, t.id, '  Isi   bensin ')).toBeNull();
    expect(getQuickTemplate(db, t.id)!.label).toBe('Isi bensin');
    expect(renameQuickTemplate(db, t.id, '   ')).toMatch(/belum diisi/);
    deleteQuickTemplate(db, t.id);
    expect(listQuickTemplates(db)).toHaveLength(0);
    expect(getQuickTemplate(db, t.id)).toBeUndefined();
    restoreQuickTemplate(db, t.id);
    expect(listQuickTemplates(db)).toHaveLength(1);
  });
});
