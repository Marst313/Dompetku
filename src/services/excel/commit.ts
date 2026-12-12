/**
 * Tulis rencana impor dalam SATU transaksi SQLite (§8.6 langkah 5) dan batalkan impor (langkah 6).
 */
import { and, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import {
  assets,
  categories,
  goldHoldings,
  goldLots,
  importBatches,
  transactions,
  type ImportBatch,
} from '@/db/schema';
import type { Db } from '@/db/types';
import { DAY_MS } from '@/lib/date';
import { uuidv7 } from '@/lib/uuid';

import { isCorrection, validRowCount, type ImportPlan, type Ref } from './plan';

/** Impor bisa dibatalkan selama 24 jam (§8.6). */
export const UNDO_WINDOW_MS = DAY_MS;

export type CommitResult = { batchId: string; transactions: number; goldLots: number };

export function commitImport(db: Db, plan: ImportPlan, now = Date.now()): CommitResult {
  return db.transaction((tx) => {
    const ids = new Map<Ref, string>();
    const resolve = (ref: Ref | null): string | null => (ref === null ? null : (ids.get(ref) ?? ref));

    // Aset baru (+ data emas untuk aset bertipe emas)
    let order = tx.select({ id: assets.id }).from(assets).all().length;
    for (const a of plan.newAssets) {
      const id = uuidv7(now);
      ids.set(a.ref, id);
      tx.insert(assets)
        .values({ id, name: a.name, type: a.type, sortOrder: order++, createdAt: now, updatedAt: now })
        .run();
    }
    const goldAssetIds = new Set(
      tx.select({ id: assets.id }).from(assets).where(eq(assets.type, 'gold')).all().map((a) => a.id),
    );
    for (const id of goldAssetIds) {
      tx.insert(goldHoldings).values({ assetId: id, createdAt: now, updatedAt: now }).onConflictDoNothing().run();
    }

    // Kategori baru: induk dulu, lalu sub (ikon & warna netral; bisa diubah di layar Kategori)
    const sorted = [...plan.newCategories].sort((a, b) => Number(a.parentRef !== null) - Number(b.parentRef !== null));
    for (const c of sorted) {
      const id = uuidv7(now);
      ids.set(c.ref, id);
      tx.insert(categories)
        .values({
          id,
          parentId: resolve(c.parentRef),
          name: c.name,
          emoji: c.emoji,
          icon: 'other',
          color: 'slate',
          kind: c.kind,
          sortOrder: 1000,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    const batchId = uuidv7(now);
    tx.insert(importBatches)
      .values({
        id: batchId,
        fileName: plan.fileName,
        totalRows: plan.totalRows,
        validRows: validRowCount(plan),
        failedRows: plan.errors.length,
        duplicateRows: plan.duplicates.length,
        committedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const txIdByRow = new Map<number, string>();
    for (const t of plan.transactions) {
      const id = uuidv7(now);
      txIdByRow.set(t.row, id);
      tx.insert(transactions)
        .values({
          id,
          type: t.type,
          assetId: resolve(t.assetRef)!,
          toAssetId: resolve(t.toAssetRef),
          categoryId: resolve(t.categoryRef),
          subcategoryId: resolve(t.subcategoryRef),
          amount: t.amount,
          note: t.note,
          description: t.description,
          flagged: t.flagged,
          occurredAt: t.occurredAt,
          source: 'import',
          importBatchId: batchId,
          dedupeHash: t.dedupeHash,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    for (const l of plan.goldLots) {
      tx.insert(goldLots)
        .values({
          id: uuidv7(now),
          assetId: resolve(l.assetRef)!,
          side: l.side,
          occurredAt: l.occurredAt,
          amount: l.amount,
          milligrams: l.milligrams,
          pricePerGram: l.amount > 0 && l.milligrams > 0 ? Math.round((l.amount * 1000) / l.milligrams) : 0,
          note: l.note,
          // Koreksi saldo gram hasil ekspor Dompetku → tetap koreksi (bukan "perlu dilengkapi").
          ...(isCorrection(l) ? { kind: 'correction' as const, reviewed: true } : {}),
          transactionId: l.txRow !== null ? (txIdByRow.get(l.txRow) ?? null) : null,
          importBatchId: batchId,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    return { batchId, transactions: plan.transactions.length, goldLots: plan.goldLots.length };
  });
}

/** Impor terakhir yang belum dibatalkan. */
export function lastImport(db: Db): ImportBatch | undefined {
  return db
    .select()
    .from(importBatches)
    .where(and(isNotNull(importBatches.committedAt), isNull(importBatches.undoneAt)))
    .orderBy(desc(importBatches.committedAt))
    .get();
}

export function canUndo(batch: ImportBatch | undefined, now = Date.now()): boolean {
  return !!batch?.committedAt && !batch.undoneAt && now - batch.committedAt < UNDO_WINDOW_MS;
}

/**
 * Batalkan impor: hapus semua transaksi & lot emas dari batch ini.
 * Aset & kategori yang sempat dibuat tetap ada (mungkin sudah dipakai transaksi lain).
 */
export function undoImport(db: Db, batchId: string, now = Date.now()): number {
  return db.transaction((tx) => {
    const batch = tx.select().from(importBatches).where(eq(importBatches.id, batchId)).get();
    if (!batch || batch.undoneAt) return 0;
    const txIds = tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.importBatchId, batchId))
      .all()
      .map((t) => t.id);
    tx.delete(goldLots).where(eq(goldLots.importBatchId, batchId)).run();
    if (txIds.length) {
      // Lot emas manual yang menunjuk transaksi impor ini dilepas dulu.
      tx.update(goldLots).set({ transactionId: null }).where(inArray(goldLots.transactionId, txIds)).run();
      tx.delete(transactions).where(eq(transactions.importBatchId, batchId)).run();
    }
    tx.update(importBatches).set({ undoneAt: now, updatedAt: now }).where(eq(importBatches.id, batchId)).run();
    return txIds.length;
  });
}
