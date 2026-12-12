import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { eq, sql } from 'drizzle-orm';

import { assets, categories, transactions } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { createAsset } from '@/repositories/assets';
import {
  BackupError,
  type BackupReader,
  inspectDbBackup,
  inspectXlsxBackup,
  lastBackupAt,
  restoreDbBackup,
  restoreXlsxBackup,
  vacuumInto,
} from '@/services/backup';
import { exportWorkbook } from '@/services/excel/export';
import { recordGoldTrade, goldHolding, setManualGoldPrice } from '@/services/gold';
import { createTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

const TMP = process.env.TMPDIR ?? '/tmp';
let n = 0;
const tmpPath = () => `${TMP.replace(/\/$/, '')}/dompetku-test-${process.pid}-${Date.now()}-${n++}.db`;

/** Pembaca berkas backup seperti di HP: koneksi terpisah. */
const reader = (path: string): BackupReader => {
  if (!existsSync(path)) throw new Error('tidak ada');
  const conn = new DatabaseSync(path);
  return { all: (q) => conn.prepare(q).all() as never[], close: () => conn.close() };
};
const read = <T,>(path: string, fn: (r: BackupReader) => T) => {
  const r = reader(path);
  try {
    return fn(r);
  } finally {
    r.close();
  }
};

const dump = (db: Db) =>
  ['assets', 'categories', 'transactions', 'gold_lots', 'gold_prices', 'quick_templates'].map((t) =>
    db.all(sql.raw(`SELECT * FROM ${t} ORDER BY 1`)),
  );

async function seeded() {
  const { db } = await createTestDb();
  ensureDefaults(db, 1);
  const tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  const emas = createAsset(db, 'Emas', 'gold', 2).id;
  const makanan = db.select().from(categories).where(eq(categories.name, 'Makanan')).get()!.id;
  createTransaction(db, {
    type: 'expense', assetId: tunai, categoryId: makanan, amount: 45000, note: 'Makan', occurredAt: 1_700_000_000_000, saveAsQuickTemplate: true,
  });
  recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: tunai, amount: 2_000_000, milligrams: 1000, occurredAt: 1_700_000_100_000, note: '' });
  setManualGoldPrice(db, 2_100_000, 1_700_000_200_000);
  return { db, tunai, emas };
}

describe('backup & pulihkan (§11)', () => {
  it('.db: backup → ubah data → ringkasan → pulihkan = identik', async () => {
    const { db, tunai } = await seeded();
    const path = tmpPath();
    vacuumInto(db, path, 1_800_000_000_000);
    expect(existsSync(path)).toBe(true);
    expect(lastBackupAt(db)).toBe(1_800_000_000_000);
    const before = dump(db);

    // Data berubah setelah backup
    db.update(transactions).set({ amount: 1 }).run();
    createAsset(db, 'Baru', 'bank', 3);
    expect(dump(db)).not.toEqual(before);

    expect(read(path, inspectDbBackup)).toEqual({
      transactions: 2,
      assets: 2,
      categories: 14,
      goldLots: 1,
      first: 1_700_000_000_000,
      last: 1_700_000_100_000,
    });
    read(path, (r) => restoreDbBackup(db, r));
    expect(dump(db)).toEqual(before);
    expect(lastBackupAt(db)).toBe(1_800_000_000_000);
    expect(db.select().from(assets).where(eq(assets.id, tunai)).get()).toBeTruthy();
  });

  it('.db ke database kosong (pindah HP)', async () => {
    const { db } = await seeded();
    const path = tmpPath();
    vacuumInto(db, path);
    const { db: fresh } = await createTestDb();
    read(path, (r) => restoreDbBackup(fresh, r));
    expect(dump(fresh)).toEqual(dump(db));
  });

  it('menolak berkas yang bukan backup Dompetku', async () => {
    const { db } = await seeded();
    const { db: other } = await createTestDb();
    other.run(sql`DROP TABLE gold_lots`);
    other.run(sql`DROP TABLE quick_templates`);
    other.run(sql`DROP TABLE transactions`);
    const path = tmpPath();
    other.run(sql`VACUUM INTO ${path}`);
    expect(() => read(path, inspectDbBackup)).toThrow(BackupError);
    // Data sekarang tidak tersentuh bila berkas ditolak.
    const before = dump(db);
    expect(() => read(path, (r) => restoreDbBackup(db, r))).toThrow(BackupError);
    expect(dump(db)).toEqual(before);
  });

  it('menolak backup berisi nilai jenis yang tidak dikenal (data tidak berubah)', async () => {
    const { db } = await seeded();
    const { db: other } = await seeded();
    other.run(sql`UPDATE assets SET type = 'crypto' WHERE name = 'Tunai'`);
    const path = tmpPath();
    other.run(sql`VACUUM INTO ${path}`);
    const before = dump(db);
    expect(() => read(path, (r) => restoreDbBackup(db, r))).toThrow(/tidak dikenali/);
    expect(dump(db)).toEqual(before);
  });

  it('.xlsx: pratinjau tidak mengubah data; pulihkan menimpa semua', async () => {
    const { db, emas } = await seeded();
    const bytes = exportWorkbook(db, { includeTransfers: true });
    createAsset(db, 'Hilang setelah pulihkan', 'bank', 9);
    const before = dump(db);

    const preview = inspectXlsxBackup(db, bytes, 'b.xlsx');
    expect(preview).toMatchObject({ rows: 3, failed: 0 });
    expect(dump(db)).toEqual(before);

    expect(restoreXlsxBackup(db, bytes, 'b.xlsx')).toBe(3);
    const names = db.select({ name: assets.name }).from(assets).all().map((a) => a.name).sort();
    expect(names).toEqual(['Emas', 'Tunai']);
    const gold = db.select().from(assets).where(eq(assets.type, 'gold')).get()!;
    expect(gold.id).not.toBe(emas);
    expect(goldHolding(db, gold.id)).toEqual({ milligrams: 1000, costBasis: 2_000_000, incomplete: 0 });
  });
});

describe('backup gagal', () => {
  it('waktu backup terakhir tidak berubah bila salinan gagal dibuat', async () => {
    const { db } = await seeded();
    vacuumInto(db, tmpPath(), 1000);
    expect(() =>
      vacuumInto(db, 'x', 2000, () => {
        throw new Error('cannot VACUUM');
      }),
    ).toThrow();
    expect(lastBackupAt(db)).toBe(1000);
    const { db: fresh } = await createTestDb();
    expect(() => vacuumInto(fresh, 'x', 3000, () => { throw new Error('x'); })).toThrow();
    expect(lastBackupAt(fresh)).toBeNull();
  });
});
