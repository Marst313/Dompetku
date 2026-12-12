import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { assets, goldLots, transactions, type Asset, type AssetType, type Transaction } from '@/db/schema';
import type { Db } from '@/db/types';
import { MAX_NAME } from '@/lib/limits';
import { uuidv7 } from '@/lib/uuid';

export class AssetError extends Error {}

/** Aset aktif, urut `sort_order` — dipakai dengan `useLiveQuery`. */
export function activeAssetsQuery(db: Db) {
  return db
    .select()
    .from(assets)
    .where(and(eq(assets.isArchived, false), isNull(assets.deletedAt)))
    .orderBy(asc(assets.sortOrder), asc(assets.name));
}

/** Tebakan jenis aset dari nama; bisa diubah di layar Aset. */
export function guessAssetType(name: string): AssetType {
  const n = name.toLowerCase();
  if (/tunai|cash|dompet/.test(n)) return 'cash';
  if (/emas|gold/.test(n)) return 'gold';
  if (/saham|stock/.test(n)) return 'stock';
  if (/pasar uang|reksa|money/.test(n)) return 'money_market';
  return 'bank';
}

const cleanName = (raw: string) => raw.trim().replace(/\s+/g, ' ');

function checkName(name: string) {
  if (!name) throw new AssetError('Nama aset belum diisi');
  if (name.length > MAX_NAME) throw new AssetError(`Nama aset maksimal ${MAX_NAME} karakter`);
}

export function createAsset(
  db: Db,
  rawName: string,
  type?: AssetType,
  now = Date.now(),
  openingBalance = 0,
): Asset {
  const name = cleanName(rawName);
  checkName(name);

  return db.transaction((tx) => {
    const dup = tx
      .select({ id: assets.id })
      .from(assets)
      .where(sql`lower(${assets.name}) = lower(${name})`)
      .get();
    if (dup) throw new AssetError(`Aset "${name}" sudah ada`);

    const [{ next }] = tx
      .select({ next: sql<number>`coalesce(max(${assets.sortOrder}), -1) + 1` })
      .from(assets)
      .all();
    const row = {
      id: uuidv7(now),
      name,
      type: type ?? guessAssetType(name),
      openingBalance,
      icon: null,
      color: null,
      isArchived: false,
      sortOrder: next,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    } satisfies Asset;
    tx.insert(assets).values(row).run();
    return row;
  });
}

/**
 * Saldo aset (§8.1):
 * opening_balance + Σ income − Σ expense + Σ transfer masuk − Σ transfer keluar + Σ adjustment
 */
export function assetBalance(db: Db, assetId: string): number {
  const asset = db.select({ opening: assets.openingBalance }).from(assets).where(eq(assets.id, assetId)).get();
  if (!asset) return 0;
  const [row] = db
    .select({
      delta: sql<number>`coalesce(sum(CASE
        WHEN ${transactions.type} = 'income' AND ${transactions.assetId} = ${assetId} THEN ${transactions.amount}
        WHEN ${transactions.type} = 'expense' AND ${transactions.assetId} = ${assetId} THEN -${transactions.amount}
        WHEN ${transactions.type} = 'adjustment' AND ${transactions.assetId} = ${assetId} THEN ${transactions.amount}
        WHEN ${transactions.type} = 'transfer' AND ${transactions.toAssetId} = ${assetId} THEN ${transactions.amount}
        WHEN ${transactions.type} = 'transfer' AND ${transactions.assetId} = ${assetId} THEN -${transactions.amount}
        ELSE 0 END), 0)`,
    })
    .from(transactions)
    .where(
      and(
        isNull(transactions.deletedAt),
        sql`(${transactions.assetId} = ${assetId} OR ${transactions.toAssetId} = ${assetId})`,
      ),
    )
    .all();
  return asset.opening + (row?.delta ?? 0);
}

/**
 * Pengaruh satu transaksi pada saldo satu aset (§8.1) — aturan yang sama dengan CASE SQL di atas,
 * untuk perhitungan di layar (peringatan saldo negatif, subtotal harian detail aset).
 */
export function txEffectOn(
  assetId: string,
  t: { type: Transaction['type']; amount: number; assetId: string; toAssetId: string | null },
): number {
  if (t.type === 'transfer') return (t.toAssetId === assetId ? t.amount : 0) - (t.assetId === assetId ? t.amount : 0);
  if (t.assetId !== assetId) return 0;
  return t.type === 'expense' ? -t.amount : t.amount;
}

// ── Layar Aset ──────────────────────────────────────────────────────────────

export type AssetWithBalance = Asset & { balance: number; txCount: number };

/** Semua aset (aktif dulu sesuai urutan, lalu arsip) + saldo Rupiah §8.1 dalam satu query. */
export function listAssetsWithBalance(db: Db): AssetWithBalance[] {
  const rows = db.all<{ id: string; delta: number; n: number }>(sql`
    SELECT a.id,
      coalesce(sum(CASE
        WHEN t.type = 'income'     AND t.asset_id = a.id THEN t.amount
        WHEN t.type = 'expense'    AND t.asset_id = a.id THEN -t.amount
        WHEN t.type = 'adjustment' AND t.asset_id = a.id THEN t.amount
        WHEN t.type = 'transfer'   AND t.to_asset_id = a.id THEN t.amount
        WHEN t.type = 'transfer'   AND t.asset_id = a.id THEN -t.amount
        ELSE 0 END), 0) AS delta,
      count(t.id) AS n
    FROM assets a
    LEFT JOIN transactions t ON t.deleted_at IS NULL AND (t.asset_id = a.id OR t.to_asset_id = a.id)
    WHERE a.deleted_at IS NULL
    GROUP BY a.id
  `);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const list = db
    .select()
    .from(assets)
    .where(isNull(assets.deletedAt))
    .orderBy(asc(assets.sortOrder), asc(assets.name))
    .all()
    .map((a) => ({ ...a, balance: a.openingBalance + (byId.get(a.id)?.delta ?? 0), txCount: byId.get(a.id)?.n ?? 0 }));
  return [...list.filter((a) => !a.isArchived), ...list.filter((a) => a.isArchived)];
}

export function getAsset(db: Db, id: string): Asset | null {
  return db.select().from(assets).where(and(eq(assets.id, id), isNull(assets.deletedAt))).get() ?? null;
}

export type AssetDraft = { id?: string; name: string; type: AssetType; openingBalance: number };

/** Tambah / ubah aset (nama unik tanpa beda huruf). */
export function saveAsset(db: Db, draft: AssetDraft, now = Date.now()): string {
  const name = cleanName(draft.name);
  checkName(name);
  if (!Number.isInteger(draft.openingBalance) || Math.abs(draft.openingBalance) > 999_999_999_999_999) {
    throw new AssetError('Saldo awal tidak valid');
  }
  if (!draft.id) return createAsset(db, name, draft.type, now, draft.openingBalance).id;
  const id = draft.id;
  db.transaction((tx) => {
    const dup = tx
      .select({ id: assets.id })
      .from(assets)
      .where(sql`lower(${assets.name}) = lower(${name}) AND ${assets.id} <> ${id}`)
      .get();
    if (dup) throw new AssetError(`Aset "${name}" sudah ada`);
    const current = tx.select().from(assets).where(eq(assets.id, id)).get();
    if (!current || current.deletedAt !== null) throw new AssetError('Aset tidak ditemukan');
    if (current.type === 'gold' && draft.type !== 'gold') {
      const [{ n }] = tx
        .select({ n: sql<number>`count(*)` })
        .from(goldLots)
        .where(and(eq(goldLots.assetId, id), isNull(goldLots.deletedAt)))
        .all();
      if (n > 0) throw new AssetError('Aset ini punya catatan emas, jenisnya tidak bisa diganti');
    }
    tx.update(assets)
      .set({ name, type: draft.type, openingBalance: draft.openingBalance, updatedAt: now })
      .where(eq(assets.id, id))
      .run();
  });
  return id;
}

/** Arsipkan / pulihkan aset. Aset aktif terakhir tidak bisa diarsipkan. */
export function setAssetArchived(db: Db, id: string, archived: boolean, now = Date.now()): void {
  db.transaction((tx) => {
    if (archived) {
      const [{ n }] = tx
        .select({ n: sql<number>`count(*)` })
        .from(assets)
        .where(and(eq(assets.isArchived, false), isNull(assets.deletedAt)))
        .all();
      if (n <= 1) throw new AssetError('Sisakan minimal satu aset aktif');
    }
    tx.update(assets).set({ isArchived: archived, updatedAt: now }).where(eq(assets.id, id)).run();
  });
}

export function reorderAssets(db: Db, ids: string[], now = Date.now()): void {
  db.transaction((tx) => {
    ids.forEach((id, i) => tx.update(assets).set({ sortOrder: i, updatedAt: now }).where(eq(assets.id, id)).run());
  });
}
