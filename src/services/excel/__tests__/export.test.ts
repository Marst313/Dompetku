import { readFileSync } from 'node:fs';
import { and, eq, isNull } from 'drizzle-orm';
import * as XLSX from 'xlsx';

import { assets, categories, goldLots, transactions } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { fromWibParts } from '@/lib/date';
import { createAsset } from '@/repositories/assets';
import { commitImport } from '@/services/excel/commit';
import { exportFileName, exportPreview, exportWorkbook } from '@/services/excel/export';
import { parseSheet } from '@/services/excel/parse';
import { planImport } from '@/services/excel/plan';
import { readSheetRows } from '@/services/excel/workbook';
import { correctGoldBalance, recordGoldTrade } from '@/services/gold';
import { createTransaction } from '@/services/transactions';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

const importBytes = (db: Db, bytes: Uint8Array, fileName = 'x.xlsx') => {
  const p = planImport(db, parseSheet(readSheetRows(bytes)), { fileName, autoMatch: true });
  return { plan: p, result: p.transactions.length || p.goldLots.length ? commitImport(db, p, Date.now()) : null };
};

/** Isi yang dibandingkan (tanpa id/waktu dibuat). */
function snapshot(db: Db) {
  const a = (id: string | null) => (id ? db.select().from(assets).where(eq(assets.id, id)).get()!.name : null);
  const c = (id: string | null) => (id ? db.select().from(categories).where(eq(categories.id, id)).get()!.name : null);
  const txs = db
    .select()
    .from(transactions)
    .where(isNull(transactions.deletedAt))
    .all()
    .map((t) => [t.occurredAt, t.type, a(t.assetId), a(t.toAssetId), c(t.categoryId), c(t.subcategoryId), t.amount, t.note, t.flagged, t.description].join('|'))
    .sort();
  const lots = db
    .select()
    .from(goldLots)
    .where(isNull(goldLots.deletedAt))
    .all()
    .map((l) => [l.occurredAt, l.side, l.kind, l.amount, l.milligrams, l.pricePerGram, l.note, l.transactionId !== null].join('|'))
    .sort();
  return { txs, lots };
}

const at = (day: number, h = 12, m = 0, s = 0) => fromWibParts(2026, 10, day, h, m, s);

function seed(db: Db) {
  ensureDefaults(db, 1);
  const id = (name: string, parent: string | null = null) =>
    db
      .select()
      .from(categories)
      .where(and(eq(categories.name, name), parent ? eq(categories.parentId, parent) : isNull(categories.parentId)))
      .get()!.id;
  const tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  const bca = createAsset(db, 'Bca', 'bank', 1).id;
  const emas = createAsset(db, 'Emas', 'gold', 1).id;
  const makanan = id('Makanan');
  const base = { assetId: tunai, toAssetId: null, categoryId: makanan, subcategoryId: id('Makan', makanan), note: 'Makan siang', occurredAt: at(24, 12, 30, 15) };
  createTransaction(db, { ...base, type: 'expense', amount: 45000 });
  // milidetik dibuang saat ekspor (Excel hanya sampai detik)
  createTransaction(db, { ...base, type: 'expense', subcategoryId: null, note: '', amount: 12000, occurredAt: at(23, 8, 1, 2) });
  createTransaction(db, { ...base, type: 'income', assetId: bca, categoryId: id('Gaji'), subcategoryId: null, note: 'Gaji Nov', amount: 3800000, occurredAt: at(22) });
  createTransaction(db, { ...base, type: 'transfer', assetId: bca, toAssetId: tunai, categoryId: null, subcategoryId: null, note: 'Tarik tunai', amount: 200000, occurredAt: at(21) });
  recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 5_000_000, milligrams: 2200, occurredAt: at(10, 14, 22), note: 'Beli Emas 2.2 Gram' });
  recordGoldTrade(db, { side: 'sell', goldAssetId: emas, counterAssetId: tunai, amount: 1_200_000, milligrams: 500, occurredAt: at(12), note: 'Jual emas' });
  correctGoldBalance(db, emas, 1630, at(13));
  return { tunai, bca, emas };
}

describe('ekspor Excel (§8.7)', () => {
  it('round-trip: ekspor → impor ke DB kosong → identik', async () => {
    const { db } = await createTestDb();
    seed(db);
    const before = snapshot(db);
    const bytes = exportWorkbook(db, { includeTransfers: true });

    const { db: fresh } = await createTestDb();
    ensureDefaults(fresh, 1);
    const { plan } = importBytes(fresh, bytes);
    expect(plan.errors).toEqual([]);
    expect(plan.needsCompletion).toBe(0);
    const after = snapshot(fresh);
    // Waktu dibulatkan ke detik oleh Excel.
    const toSec = (s: string) => s.replace(/^(\d+)/, (m) => String(Math.floor(Number(m) / 1000) * 1000));
    expect(after.txs).toEqual(before.txs.map(toSec));
    expect(after.lots).toEqual(before.lots.map(toSec));

    // Impor ulang ke DB yang sama → semua duplikat.
    const again = importBytes(fresh, bytes).plan;
    expect(again.transactions).toHaveLength(0);
    expect(again.goldLots).toHaveLength(0);
  });

  it('12 kolom, terbaru dulu, transfer & gram emas, sheet Ringkasan', async () => {
    const { db } = await createTestDb();
    seed(db);
    const wb = XLSX.read(exportWorkbook(db, { includeTransfers: true }), { type: 'array' });
    expect(wb.SheetNames).toEqual(['Transaksi', 'Ringkasan']);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Transaksi, { header: 1, raw: true });
    expect(rows[0]).toEqual(['Tanggal', 'Aset', 'Kategori', 'Sub kategori', 'Catatan', 'IDR', 'Pendapatan/Pengeluaran', 'Menandai', 'Deskripsi', 'Total', 'Mata uang', 'Aset']);
    const body = rows.slice(1).map((r) => r.slice(1, 7));
    expect(body[0]).toEqual(['Tunai', '🍜 Makanan', 'Makan', 'Makan siang', 45000, 'Pengeluaran']);
    expect(body).toContainEqual(['Bca', 'Tunai', '', 'Tarik tunai', 200000, 'Transfer keluar']);
    expect(body).toContainEqual(['Bca', 'Emas', '', 'Beli Emas 2.2 Gram', 5000000, 'Transfer keluar']);
    expect(body).toContainEqual(['Emas Per Gram', 'Lainnya', '', 'Beli Emas 2.2 Gram', 2.2, 'Pendapatan']);
    expect(body).toContainEqual(['Emas Per Gram', 'Tunai', '', 'Jual emas', 0.5, 'Transfer keluar']);
    expect(body).toContainEqual(['Emas Per Gram', 'Lainnya', '', 'Koreksi saldo gram', 0.07, 'Transfer keluar']);
    expect(rows[1][0]).toBeGreaterThan(rows[rows.length - 1][0] as number);

    const sum = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Ringkasan, { header: 1, raw: true });
    expect(sum).toContainEqual(['Pengeluaran', '🍜 Makanan', 57000, 2]);
    expect(sum).toContainEqual(['2026-11', 3800000, 57000, 3743000]);
  });

  it('pratinjau: jumlah baris, transfer, rentang; tanpa transfer', async () => {
    const { db } = await createTestDb();
    seed(db);
    const all = exportPreview(db, { includeTransfers: true });
    // 5 transaksi biasa + 2 transfer emas (Rp) + 3 baris gram
    expect(all).toMatchObject({ rows: 9, transfers: 6, first: at(10, 14, 22), last: at(24, 12, 30, 15) });
    expect(exportPreview(db, { includeTransfers: false }).rows).toBe(3);
    expect(exportPreview(db, { includeTransfers: true, from: at(20), to: at(23) }).rows).toBe(3);
    expect(exportFileName(at(4))).toBe('Dompetku_2026-11-04.xlsx');
  });

  it('file contoh: impor → ekspor → impor ke DB kosong → identik', async () => {
    const { db } = await createTestDb();
    ensureDefaults(db, 1);
    importBytes(db, new Uint8Array(readFileSync('assets/sample/Contoh_Dompetku.xlsx')), 'contoh.xlsx');
    const before = snapshot(db);
    expect(before.txs).toHaveLength(460);
    const { db: fresh } = await createTestDb();
    ensureDefaults(fresh, 1);
    const { plan } = importBytes(fresh, exportWorkbook(db, { includeTransfers: true }));
    expect(plan.errors).toEqual([]);
    const after = snapshot(fresh);
    expect(after.txs).toEqual(before.txs);
    expect(after.lots).toEqual(before.lots);
  });
});
