/**
 * Emas (Spesifikasi §8.4, §8.5, §15.1).
 * - Rupiah & gram disimpan terpisah per lot (`gold_lots`); gram = miligram INTEGER.
 * - Modal = Σ Rp beli − porsi modal yang dijual (rata-rata tertimbang). Lot jual yang gramnya belum
 *   diketahui mengurangi modal sebesar Rupiah-nya (perkiraan; lot itu masuk "Perlu dilengkapi").
 * - Harga buyback diisi manual (keputusan Fitur 7); `source` tetap disimpan agar provider lain bisa ditambah.
 */
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { assets, goldHoldings, goldLots, goldPrices, transactions, type GoldLot, type GoldPrice, type GoldSide } from '@/db/schema';
import type { Db } from '@/db/types';
import { dayKey, fromWibParts } from '@/lib/date';
import { MAX_MILLIGRAMS } from '@/lib/limits';
import { uuidv7 } from '@/lib/uuid';
import { GOLD_CORRECTION_NOTE } from '@/services/excel/format';
import { createTransaction, MAX_AMOUNT } from '@/services/transactions';

export class GoldError extends Error {}

/** Maks. 100 kg — batas kewajaran input. */
export { MAX_MILLIGRAMS };
/** Harga usang setelah 48 jam (§8.5). */
export const STALE_AFTER_MS = 48 * 3600_000;

export const pricePerGram = (amount: number, milligrams: number) =>
  amount > 0 && milligrams > 0 ? Math.round((amount * 1000) / milligrams) : 0;

/** Lot trade yang Rp atau gramnya kosong dan belum ditandai lengkap. */
export const isIncomplete = (l: Pick<GoldLot, 'kind' | 'amount' | 'milligrams' | 'reviewed'>) =>
  l.kind === 'trade' && !l.reviewed && (l.amount === 0 || l.milligrams === 0);

export type GoldHolding = {
  /** Saldo gram (miligram). */
  milligrams: number;
  /** Modal tersisa (Rupiah). */
  costBasis: number;
  incomplete: number;
};

/** Hitung saldo gram & modal dari lot, urut waktu. */
export function summarizeLots(lots: GoldLot[]): GoldHolding {
  const sorted = [...lots].sort((a, b) => a.occurredAt - b.occurredAt || a.createdAt - b.createdAt);
  let mg = 0;
  let cost = 0;
  let incomplete = 0;
  for (const l of sorted) {
    if (isIncomplete(l)) incomplete++;
    if (l.kind === 'correction') {
      mg += l.side === 'buy' ? l.milligrams : -l.milligrams;
      continue;
    }
    if (l.side === 'buy') {
      mg += l.milligrams;
      cost += l.amount;
    } else if (l.milligrams > 0) {
      if (mg > 0) cost -= Math.round((cost * Math.min(l.milligrams, mg)) / mg);
      mg -= l.milligrams;
    } else {
      cost -= Math.min(cost, l.amount);
    }
  }
  return { milligrams: mg, costBasis: Math.max(0, cost), incomplete };
}

export type GoldValuation = { value: number; profit: number; profitPct: number | null };

/** §8.4: nilai kini = gram × buyback; untung/rugi terhadap modal. */
export function valuate(h: Pick<GoldHolding, 'milligrams' | 'costBasis'>, buybackPerGram: number): GoldValuation {
  const value = Math.round((h.milligrams * buybackPerGram) / 1000);
  const profit = value - h.costBasis;
  return { value, profit, profitPct: h.costBasis > 0 ? (profit / h.costBasis) * 100 : null };
}

// ── Lot ────────────────────────────────────────────────────────────────────

export function listGoldLots(db: Db, assetId: string): GoldLot[] {
  return db
    .select()
    .from(goldLots)
    .where(and(eq(goldLots.assetId, assetId), isNull(goldLots.deletedAt)))
    .orderBy(desc(goldLots.occurredAt), desc(goldLots.createdAt))
    .all();
}

export function goldHolding(db: Db, assetId: string): GoldHolding {
  return summarizeLots(listGoldLots(db, assetId));
}

/** Jumlah lot "perlu dilengkapi" di semua aset emas aktif (pengingat). */
export function incompleteLotCount(db: Db): number {
  const rows = db
    .select({ kind: goldLots.kind, amount: goldLots.amount, milligrams: goldLots.milligrams, reviewed: goldLots.reviewed })
    .from(goldLots)
    .innerJoin(assets, eq(assets.id, goldLots.assetId))
    .where(and(isNull(goldLots.deletedAt), isNull(assets.deletedAt), eq(assets.isArchived, false)))
    .all();
  return rows.filter(isIncomplete).length;
}

function ensureHolding(tx: Db, assetId: string, now: number) {
  tx.insert(goldHoldings).values({ assetId, createdAt: now, updatedAt: now }).onConflictDoNothing().run();
}

function checkValues(amount: number, milligrams: number) {
  if (!Number.isInteger(amount) || amount < 0 || amount > MAX_AMOUNT) throw new GoldError('Nominal tidak valid');
  if (!Number.isInteger(milligrams) || milligrams < 0 || milligrams > MAX_MILLIGRAMS) throw new GoldError('Gram tidak valid');
}

export type GoldTradeInput = {
  side: GoldSide;
  goldAssetId: string;
  /** Beli: aset sumber uang · Jual: aset penerima uang. */
  counterAssetId: string;
  amount: number;
  milligrams: number;
  occurredAt: number;
  note: string;
};

/** Catat beli/jual: lot + transaksi transfer Rp (beli: sumber → Emas, jual: Emas → tujuan). */
export function recordGoldTrade(db: Db, input: GoldTradeInput, now = Date.now()): GoldLot {
  checkValues(input.amount, input.milligrams);
  if (input.amount <= 0) throw new GoldError('Isi nominal Rupiah');
  if (input.milligrams <= 0) throw new GoldError('Isi jumlah gram');
  return db.transaction((tx) => {
    const gold = tx.select().from(assets).where(eq(assets.id, input.goldAssetId)).get();
    if (!gold || gold.type !== 'gold' || gold.deletedAt !== null) throw new GoldError('Aset emas tidak ditemukan');
    if (input.side === 'sell') {
      const h = goldHolding(tx, input.goldAssetId);
      if (input.milligrams > h.milligrams) throw new GoldError('Gram yang dijual melebihi saldo gram');
    }
    const buy = input.side === 'buy';
    const t = createTransaction(
      tx,
      {
        type: 'transfer',
        assetId: buy ? input.counterAssetId : input.goldAssetId,
        toAssetId: buy ? input.goldAssetId : input.counterAssetId,
        categoryId: null,
        subcategoryId: null,
        amount: input.amount,
        note: input.note.trim() || (buy ? 'Beli emas' : 'Jual emas'),
        occurredAt: input.occurredAt,
      },
      now,
    );
    ensureHolding(tx, input.goldAssetId, now);
    const lot: GoldLot = {
      id: uuidv7(now),
      assetId: input.goldAssetId,
      side: input.side,
      kind: 'trade',
      reviewed: false,
      occurredAt: input.occurredAt,
      amount: input.amount,
      milligrams: input.milligrams,
      pricePerGram: pricePerGram(input.amount, input.milligrams),
      note: input.note.trim(),
      transactionId: t.id,
      importBatchId: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    tx.insert(goldLots).values(lot).run();
    return lot;
  });
}

/**
 * Lengkapi lot hasil impor: isi Rp/gram yang masih 0. Hanya catatan emas yang berubah —
 * transaksi Rupiah (saldo aset) tidak disentuh.
 */
export function completeGoldLot(
  db: Db,
  id: string,
  values: { amount?: number; milligrams?: number },
  now = Date.now(),
): void {
  db.transaction((tx) => {
    const lot = tx.select().from(goldLots).where(eq(goldLots.id, id)).get();
    if (!lot || lot.deletedAt !== null) throw new GoldError('Catatan emas tidak ditemukan');
    const amount = lot.amount > 0 ? lot.amount : (values.amount ?? 0);
    const milligrams = lot.milligrams > 0 ? lot.milligrams : (values.milligrams ?? 0);
    checkValues(amount, milligrams);
    tx.update(goldLots)
      .set({ amount, milligrams, pricePerGram: pricePerGram(amount, milligrams), updatedAt: now })
      .where(eq(goldLots.id, id))
      .run();
  });
}

/** "Sudah tercatat di baris lain": lot tetap dihitung apa adanya, keluar dari daftar perlu dilengkapi. */
export function setLotReviewed(db: Db, id: string, reviewed: boolean, now = Date.now()): void {
  db.update(goldLots).set({ reviewed, updatedAt: now }).where(eq(goldLots.id, id)).run();
}

/** Hapus lot (dan transfer Rp-nya bila ada). Kembalikan id yang dihapus untuk Urungkan. */
export function deleteGoldLot(db: Db, id: string, now = Date.now()): { lotId: string; transactionId: string | null } {
  return db.transaction((tx) => {
    const lot = tx.select().from(goldLots).where(eq(goldLots.id, id)).get();
    if (!lot || lot.deletedAt !== null) throw new GoldError('Catatan emas tidak ditemukan');
    tx.update(goldLots).set({ deletedAt: now, updatedAt: now }).where(eq(goldLots.id, id)).run();
    if (lot.transactionId) {
      tx.update(transactions)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(transactions.id, lot.transactionId), isNull(transactions.deletedAt)))
        .run();
    }
    return { lotId: id, transactionId: lot.transactionId };
  });
}

export function restoreGoldLot(db: Db, ref: { lotId: string; transactionId: string | null }, now = Date.now()): void {
  db.transaction((tx) => {
    tx.update(goldLots).set({ deletedAt: null, updatedAt: now }).where(eq(goldLots.id, ref.lotId)).run();
    if (ref.transactionId) {
      tx.update(transactions).set({ deletedAt: null, updatedAt: now }).where(eq(transactions.id, ref.transactionId)).run();
    }
  });
}

/**
 * Samakan saldo gram dengan aplikasi Pegadaian: buat lot koreksi sebesar selisihnya (modal tidak berubah).
 * Mengembalikan lot koreksi, atau null bila sudah sama.
 */
export function correctGoldBalance(db: Db, assetId: string, targetMilligrams: number, now = Date.now()): GoldLot | null {
  checkValues(0, targetMilligrams);
  return db.transaction((tx) => {
    const diff = targetMilligrams - goldHolding(tx, assetId).milligrams;
    if (diff === 0) return null;
    ensureHolding(tx, assetId, now);
    const lot: GoldLot = {
      id: uuidv7(now),
      assetId,
      side: diff > 0 ? 'buy' : 'sell',
      kind: 'correction',
      reviewed: true,
      occurredAt: now,
      amount: 0,
      milligrams: Math.abs(diff),
      pricePerGram: 0,
      note: GOLD_CORRECTION_NOTE,
      transactionId: null,
      importBatchId: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    tx.insert(goldLots).values(lot).run();
    return lot;
  });
}

// ── Harga ──────────────────────────────────────────────────────────────────

export function latestGoldPrice(db: Db): GoldPrice | null {
  return db.select().from(goldPrices).orderBy(desc(goldPrices.priceDate), desc(goldPrices.fetchedAt)).get() ?? null;
}

/** Isi harga buyback manual untuk satu tanggal (WIB); menimpa harga tanggal yang sama. */
export function setManualGoldPrice(db: Db, buybackPerGram: number, at: number, now = Date.now()): void {
  if (!Number.isInteger(buybackPerGram) || buybackPerGram <= 0 || buybackPerGram > MAX_AMOUNT) {
    throw new GoldError('Harga buyback tidak valid');
  }
  const row = { priceDate: dayKey(at), buyPricePerGram: null, buybackPricePerGram: buybackPerGram, source: 'manual', fetchedAt: now };
  db.insert(goldPrices)
    .values(row)
    .onConflictDoUpdate({ target: goldPrices.priceDate, set: { buybackPricePerGram: buybackPerGram, source: 'manual', fetchedAt: now } })
    .run();
}

/** Awal hari harga (WIB). */
export function priceDayStart(p: Pick<GoldPrice, 'priceDate'>): number {
  const [y, m, d] = p.priceDate.split('-').map(Number);
  return fromWibParts(y, m - 1, d);
}

/** Usang bila tanggal harga sudah lebih dari 48 jam lalu (§8.5). */
export const isPriceStale = (p: Pick<GoldPrice, 'priceDate'>, now: number) => now - priceDayStart(p) > STALE_AFTER_MS;

export const priceSourceLabel = (source: string) => (source === 'manual' ? 'diisi manual' : source.replace(/^auto:/, ''));

/** Aset emas aktif pertama (untuk kartu emas & pengingat). */
export function primaryGoldAsset(db: Db) {
  return (
    db
      .select()
      .from(assets)
      .where(and(eq(assets.type, 'gold'), eq(assets.isArchived, false), isNull(assets.deletedAt)))
      .orderBy(asc(assets.sortOrder))
      .get() ?? null
  );
}
