import { eq } from 'drizzle-orm';

import { assets, goldLots, transactions, type GoldLot } from '@/db/schema';
import { ensureDefaults } from '@/db/seed';
import type { Db } from '@/db/types';
import { createAsset, listAssetsWithBalance, reorderAssets, saveAsset, setAssetArchived } from '@/repositories/assets';
import { assetOverview } from '@/services/assets';
import {
  completeGoldLot,
  correctGoldBalance,
  deleteGoldLot,
  goldHolding,
  incompleteLotCount,
  isPriceStale,
  latestGoldPrice,
  recordGoldTrade,
  restoreGoldLot,
  setLotReviewed,
  setManualGoldPrice,
  summarizeLots,
  valuate,
} from '@/services/gold';
import { setSetting, SETTING } from '@/repositories/settings';
import { buildReminders } from '@/services/reminders';
import { assetsSummary } from '@/services/stats';
import { createTestDb } from '@/test/test-db';

jest.mock('expo-crypto', () => ({
  getRandomValues: (a: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(a),
}));

let db: Db;
let tunai: string;
let bca: string;
let emas: string;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);

beforeEach(async () => {
  ({ db } = await createTestDb());
  ensureDefaults(db, 1);
  tunai = db.select().from(assets).where(eq(assets.name, 'Tunai')).get()!.id;
  bca = createAsset(db, 'Bca', 'bank', 2, 10_000_000).id;
  emas = createAsset(db, 'Emas', 'gold', 3).id;
});

const lot = (o: Partial<GoldLot>): GoldLot => ({
  id: Math.random().toString(),
  assetId: 'a',
  side: 'buy',
  kind: 'trade',
  reviewed: false,
  occurredAt: T0,
  amount: 0,
  milligrams: 0,
  pricePerGram: 0,
  note: '',
  transactionId: null,
  importBatchId: null,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
  ...o,
});

describe('valuasi emas (§8.4)', () => {
  it('contoh spesifikasi: 5,25 g × Rp2.400.000 dari modal Rp12.000.000', () => {
    const v = valuate({ milligrams: 5_250, costBasis: 12_000_000 }, 2_400_000);
    expect(v.value).toBe(12_600_000);
    expect(v.profit).toBe(600_000);
    expect(v.profitPct).toBeCloseTo(5, 2);
  });

  it('jual: modal berkurang proporsional gram (rata-rata tertimbang)', () => {
    const h = summarizeLots([
      lot({ amount: 1_000_000, milligrams: 1000, occurredAt: T0 }),
      lot({ amount: 3_000_000, milligrams: 1000, occurredAt: T0 + DAY }),
      lot({ side: 'sell', amount: 2_500_000, milligrams: 500, occurredAt: T0 + 2 * DAY }),
    ]);
    // modal 4jt untuk 2 g → jual 0,5 g = 1/4 modal.
    expect(h).toEqual({ milligrams: 1500, costBasis: 3_000_000, incomplete: 0 });
  });

  it('data impor tak lengkap: jual tanpa gram mengurangi modal sebesar Rupiah-nya; koreksi tak mengubah modal', () => {
    const lots = [
      lot({ amount: 6_000_000, occurredAt: T0 }),
      lot({ side: 'sell', milligrams: 1000, occurredAt: T0 + DAY }),
      lot({ milligrams: 8000, occurredAt: T0 + DAY }),
      lot({ side: 'sell', amount: 500_000, occurredAt: T0 + 2 * DAY }),
      lot({ kind: 'correction', side: 'sell', milligrams: 70, reviewed: true, occurredAt: T0 + 3 * DAY }),
    ];
    expect(summarizeLots(lots)).toEqual({ milligrams: 6930, costBasis: 5_500_000, incomplete: 4 });
  });
});

describe('beli / jual / lengkapi', () => {
  it('beli: lot + transfer Bca → Emas; jual: Emas → Tunai; gram jual tak boleh melebihi saldo', () => {
    const buy = recordGoldTrade(db, {
      side: 'buy',
      goldAssetId: emas,
      counterAssetId: bca,
      amount: 5_000_000,
      milligrams: 2000,
      occurredAt: T0,
      note: '',
    });
    expect(buy).toMatchObject({ pricePerGram: 2_500_000, kind: 'trade' });
    const t = db.select().from(transactions).where(eq(transactions.id, buy.transactionId!)).get()!;
    expect(t).toMatchObject({ type: 'transfer', assetId: bca, toAssetId: emas, amount: 5_000_000, note: 'Beli emas' });

    expect(() =>
      recordGoldTrade(db, { side: 'sell', goldAssetId: emas, counterAssetId: tunai, amount: 1, milligrams: 2001, occurredAt: T0, note: '' }),
    ).toThrow(/melebihi/);
    recordGoldTrade(db, { side: 'sell', goldAssetId: emas, counterAssetId: tunai, amount: 1_300_000, milligrams: 500, occurredAt: T0 + DAY, note: 'Jual' });
    expect(goldHolding(db, emas)).toEqual({ milligrams: 1500, costBasis: 3_750_000, incomplete: 0 });

    const balances = Object.fromEntries(listAssetsWithBalance(db).map((a) => [a.name, a.balance]));
    expect(balances).toMatchObject({ Bca: 5_000_000, Emas: 3_700_000, Tunai: 1_300_000 });
  });

  it('lengkapi lot impor, tandai lengkap, hapus & urungkan', () => {
    const now = 1;
    const base = { assetId: emas, kind: 'trade' as const, reviewed: false, occurredAt: T0, pricePerGram: 0, note: '', transactionId: null, importBatchId: null, createdAt: now, updatedAt: now, deletedAt: null };
    db.insert(goldLots).values([
      { ...base, id: 'rp', side: 'buy', amount: 500_000, milligrams: 0 },
      { ...base, id: 'g', side: 'buy', amount: 0, milligrams: 8000 },
    ]).run();
    expect(incompleteLotCount(db)).toBe(2);

    completeGoldLot(db, 'rp', { milligrams: 100, amount: 999 });
    expect(db.select().from(goldLots).where(eq(goldLots.id, 'rp')).get()).toMatchObject({
      amount: 500_000, // nilai yang sudah ada tidak ditimpa
      milligrams: 100,
      pricePerGram: 5_000_000,
    });
    setLotReviewed(db, 'g', true);
    expect(incompleteLotCount(db)).toBe(0);

    const trade = recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 1_000_000, milligrams: 400, occurredAt: T0, note: '' });
    const ref = deleteGoldLot(db, trade.id);
    expect(db.select().from(transactions).where(eq(transactions.id, trade.transactionId!)).get()!.deletedAt).not.toBeNull();
    expect(goldHolding(db, emas).milligrams).toBe(8100);
    restoreGoldLot(db, ref);
    expect(goldHolding(db, emas).milligrams).toBe(8500);
  });

  it('samakan saldo gram dengan aplikasi Pegadaian', () => {
    recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 2_000_000, milligrams: 1000, occurredAt: T0, note: '' });
    expect(correctGoldBalance(db, emas, 1000)).toBeNull();
    const c = correctGoldBalance(db, emas, 930)!;
    expect(c).toMatchObject({ side: 'sell', kind: 'correction', milligrams: 70, amount: 0, reviewed: true });
    expect(goldHolding(db, emas)).toEqual({ milligrams: 930, costBasis: 2_000_000, incomplete: 0 });
  });
});

describe('harga & ringkasan aset', () => {
  it('harga manual per tanggal; usang setelah 48 jam', () => {
    expect(latestGoldPrice(db)).toBeNull();
    const at = Date.UTC(2026, 11, 3, 3); // 3 Des 10:00 WIB
    setManualGoldPrice(db, 2_400_000, at, at);
    setManualGoldPrice(db, 2_450_000, at + 3600_000, at + 3600_000); // tanggal sama → ditimpa
    const p = latestGoldPrice(db)!;
    expect(p).toMatchObject({ priceDate: '2026-12-03', buybackPricePerGram: 2_450_000, source: 'manual' });
    expect(isPriceStale(p, Date.UTC(2026, 11, 4, 12))).toBe(false);
    expect(isPriceStale(p, Date.UTC(2026, 11, 5, 18))).toBe(true);
    expect(() => setManualGoldPrice(db, 0, at)).toThrow();
  });

  it('Total Aset memakai nilai emas kini bila ada harga', () => {
    recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 5_000_000, milligrams: 2000, occurredAt: T0, note: '' });
    expect(assetsSummary(db)).toEqual({ total: 10_000_000, count: 3 });
    setManualGoldPrice(db, 2_600_000, T0);
    const o = assetOverview(db);
    expect(o.items.find((a) => a.id === emas)).toMatchObject({
      balance: 5_000_000,
      display: 5_200_000,
      gold: { valuation: { value: 5_200_000, profit: 200_000 } },
    });
    expect(assetsSummary(db)).toEqual({ total: 10_200_000, count: 3 });
  });
});

describe('kelola aset', () => {
  it('tambah/ubah, nama unik, arsip, urutan, jenis emas terkunci bila ada lot', () => {
    const id = saveAsset(db, { name: ' Pasar  Uang ', type: 'money_market', openingBalance: 250_000 });
    expect(listAssetsWithBalance(db).find((a) => a.id === id)).toMatchObject({ name: 'Pasar Uang', balance: 250_000 });
    expect(() => saveAsset(db, { id, name: 'tunai', type: 'cash', openingBalance: 0 })).toThrow(/sudah ada/);
    saveAsset(db, { id, name: 'Reksa Dana', type: 'money_market', openingBalance: 300_000 });
    expect(listAssetsWithBalance(db).find((a) => a.id === id)!.balance).toBe(300_000);

    setAssetArchived(db, id, true);
    const list = listAssetsWithBalance(db);
    expect(list.at(-1)).toMatchObject({ id, isArchived: true });
    expect(assetsSummary(db).count).toBe(3);

    reorderAssets(db, [emas, bca, tunai]);
    expect(listAssetsWithBalance(db).slice(0, 3).map((a) => a.name)).toEqual(['Emas', 'Bca', 'Tunai']);

    recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 1, milligrams: 1, occurredAt: T0, note: '' });
    expect(() => saveAsset(db, { id: emas, name: 'Emas', type: 'bank', openingBalance: 0 })).toThrow(/catatan emas/);

    setAssetArchived(db, emas, true);
    setAssetArchived(db, bca, true);
    expect(() => setAssetArchived(db, tunai, true)).toThrow(/minimal satu/);
  });
});

describe('pengingat', () => {
  const gold = (now: number) => buildReminders(db, now).filter((r) => r.key !== 'backup');
  it('harga belum diisi / usang & lot perlu dilengkapi', () => {
    expect(buildReminders(db, T0)).toEqual([]); // belum ada data sama sekali
    recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 1_000_000, milligrams: 500, occurredAt: T0, note: '' });
    expect(gold(T0).map((r) => r.key)).toEqual(['gold-price']);
    setManualGoldPrice(db, 2_000_000, T0, T0);
    expect(gold(T0 + DAY)).toEqual([]);
    expect(gold(T0 + 3 * DAY).map((r) => r.title)).toEqual(['Harga emas sudah usang']);
    db.insert(goldLots)
      .values({ id: 'x', assetId: emas, side: 'buy', occurredAt: T0, amount: 500_000, milligrams: 0, pricePerGram: 0, createdAt: 1, updatedAt: 1 })
      .run();
    expect(gold(T0 + DAY).map((r) => r.title)).toEqual(['1 catatan emas perlu dilengkapi']);
  });

  it('backup: belum pernah → diingatkan; setelah backup diam 30 hari', () => {
    recordGoldTrade(db, { side: 'buy', goldAssetId: emas, counterAssetId: bca, amount: 1_000_000, milligrams: 500, occurredAt: T0, note: '' });
    const backup = (now: number) => buildReminders(db, now).find((r) => r.key === 'backup');
    expect(backup(T0)).toMatchObject({ title: 'Belum pernah backup', target: { kind: 'settings' } });
    setSetting(db, SETTING.lastBackupAt, String(T0));
    expect(backup(T0 + 30 * DAY)).toBeUndefined();
    expect(backup(T0 + 31 * DAY)?.title).toBe('Backup terakhir 31 hari lalu');
  });
});
