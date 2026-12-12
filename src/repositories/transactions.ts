import { and, desc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { alias, type SQLiteSelect } from 'drizzle-orm/sqlite-core';

import { assets, categories, transactions, type Transaction, type TransactionType } from '@/db/schema';
import type { Db } from '@/db/types';
import { startOfDay } from '@/lib/date';

/** Baris daftar transaksi beserta nama kategori/aset (untuk Beranda & Riwayat). */
export type TxListItem = {
  id: string;
  type: TransactionType;
  amount: number;
  note: string;
  occurredAt: number;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  subcategoryName: string | null;
  assetId: string;
  assetName: string;
  toAssetId: string | null;
  toAssetName: string | null;
};

export type TxFilter = {
  from?: number;
  to?: number;
  type?: TransactionType;
  /** Kategori induk (06 Kategori → rincian). */
  categoryId?: string;
  /** Beberapa kategori induk sekaligus (filter kategori Riwayat). Kosong = semua. */
  categoryIds?: string[];
  /** Aset sumber ATAU tujuan (detail aset). */
  assetId?: string;
  /** Cari di catatan, kategori, sub kategori, dan nama aset. */
  q?: string;
  limit?: number;
};

const cat = alias(categories, 'cat');
const sub = alias(categories, 'sub');
const acc = alias(assets, 'acc');
const toAcc = alias(assets, 'to_acc');

/** Tabel yang memengaruhi daftar (untuk `useDbQuery`). */
export const TX_LIST_TABLES = ['transactions', 'categories', 'assets'] as const;

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (m) => `\\${m}`);

/** Kondisi WHERE untuk filter daftar — dipakai bersama oleh list, hitung, dan halaman. */
function txWhere(f: TxFilter): SQL[] {
  const where: SQL[] = [isNull(transactions.deletedAt)];
  if (f.from !== undefined) where.push(gte(transactions.occurredAt, f.from));
  if (f.to !== undefined) where.push(lt(transactions.occurredAt, f.to));
  if (f.type) where.push(eq(transactions.type, f.type));
  if (f.categoryId) where.push(eq(transactions.categoryId, f.categoryId));
  if (f.categoryIds?.length) where.push(inArray(transactions.categoryId, f.categoryIds));
  if (f.assetId) where.push(or(eq(transactions.assetId, f.assetId), eq(transactions.toAssetId, f.assetId))!);
  const q = f.q?.trim().toLowerCase();
  if (q) {
    const like = `%${escapeLike(q)}%`;
    const m = (col: SQL | typeof transactions.note) => sql`lower(${col}) LIKE ${like} ESCAPE '\\'`;
    where.push(
      or(m(transactions.note), m(sql`${cat.name}`), m(sql`${sub.name}`), m(sql`${acc.name}`), m(sql`${toAcc.name}`))!,
    );
  }
  return where;
}

/** FROM transaksi + join nama kategori/aset (pencarian `q` memakai kolom join). */
function withNames<T extends SQLiteSelect>(qb: T) {
  return qb
    .innerJoin(acc, eq(acc.id, transactions.assetId))
    .leftJoin(toAcc, eq(toAcc.id, transactions.toAssetId))
    .leftJoin(cat, eq(cat.id, transactions.categoryId))
    .leftJoin(sub, eq(sub.id, transactions.subcategoryId));
}

const NEWEST_FIRST = [desc(transactions.occurredAt), desc(transactions.createdAt)];

export function listTransactions(db: Db, f: TxFilter = {}): TxListItem[] {
  const query = withNames(
    db.select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      note: transactions.note,
      occurredAt: transactions.occurredAt,
      categoryName: cat.name,
      categoryIcon: cat.icon,
      categoryColor: cat.color,
      subcategoryName: sub.name,
      assetId: transactions.assetId,
      assetName: acc.name,
      toAssetId: transactions.toAssetId,
      toAssetName: toAcc.name,
    })
      .from(transactions)
      .$dynamic(),
  )
    .where(and(...txWhere(f)))
    .orderBy(...NEWEST_FIRST);

  return (f.limit ? query.limit(f.limit) : query).all();
}

/** Jumlah transaksi yang cocok dengan filter (tanpa memuat barisnya). */
export function countTransactions(db: Db, f: TxFilter = {}): number {
  const row = withNames(db.select({ n: sql<number>`count(*)` }).from(transactions).$dynamic())
    .where(and(...txWhere(f)))
    .get();
  return row?.n ?? 0;
}

/** Waktu transaksi pertama yang cocok dengan filter, diurutkan terbaru dulu, setelah melewati `offset` baris. */
function occurredAtAt(db: Db, f: TxFilter, offset: number): number | undefined {
  return withNames(db.select({ at: transactions.occurredAt }).from(transactions).$dynamic())
    .where(and(...txWhere(f)))
    .orderBy(...NEWEST_FIRST)
    .limit(1)
    .offset(offset)
    .get()?.at;
}

export type TxPage = { items: TxListItem[]; hasMore: boolean };

/**
 * Halaman daftar untuk infinite scroll: minimal `minRows` transaksi terbaru, dibulatkan ke HARI UTUH (WIB)
 * agar subtotal harian tidak pernah terpotong di ujung halaman.
 */
export function listTransactionsPage(db: Db, f: TxFilter, minRows: number): TxPage {
  const lastAt = occurredAtAt(db, f, minRows - 1);
  if (lastAt === undefined) return { items: listTransactions(db, f), hasMore: false };
  const cutoff = Math.max(startOfDay(lastAt), f.from ?? -Infinity);
  const items = listTransactions(db, { ...f, from: cutoff });
  const hasMore = occurredAtAt(db, { ...f, to: cutoff }, 0) !== undefined;
  return { items, hasMore };
}

/**
 * Saran catatan dari riwayat (form transaksi): catatan berbeda (abaikan besar/kecil huruf) yang memuat `q`,
 * yang diawali `q` dulu, lalu paling sering & terbaru. Teks yang sama persis dengan `q` tidak disarankan.
 */
export function noteSuggestions(
  db: Db,
  { q = '', type, limit = 6 }: { q?: string; type?: TransactionType; limit?: number },
): string[] {
  const term = q.trim().toLowerCase();
  const where: SQL[] = [isNull(transactions.deletedAt), sql`trim(${transactions.note}) <> ''`];
  if (type) where.push(eq(transactions.type, type));
  if (term) {
    where.push(sql`lower(${transactions.note}) LIKE ${`%${escapeLike(term)}%`} ESCAPE '\\'`);
    where.push(sql`lower(trim(${transactions.note})) <> ${term}`);
  }
  const key = sql`lower(trim(${transactions.note}))`;
  const startsWith = term ? sql`${key} LIKE ${`${escapeLike(term)}%`} ESCAPE '\\'` : sql`0`;
  return db
    .select({
      // Ejaan dari pemakaian terbaru (SQLite: kolom polos ikut baris max()).
      note: sql<string>`trim(${transactions.note})`,
      last: sql<number>`max(${transactions.occurredAt})`,
    })
    .from(transactions)
    .where(and(...where))
    .groupBy(key)
    .orderBy(desc(sql`max(${startsWith})`), desc(sql`count(*)`), desc(sql`max(${transactions.occurredAt})`))
    .limit(limit)
    .all()
    .map((r) => r.note);
}

/** Jumlah transaksi per jenis dalam rentang (chip filter Riwayat); `categoryIds` ikut membatasi bila diisi. */
export function countByType(
  db: Db,
  from: number,
  to: number,
  categoryIds: string[] = [],
): Record<TransactionType | 'all', number> {
  const where: SQL[] = [isNull(transactions.deletedAt), gte(transactions.occurredAt, from), lt(transactions.occurredAt, to)];
  if (categoryIds.length) where.push(inArray(transactions.categoryId, categoryIds));
  const rows = db
    .select({ type: transactions.type, n: sql<number>`count(*)` })
    .from(transactions)
    .where(and(...where))
    .groupBy(transactions.type)
    .all();
  const out = { all: 0, expense: 0, income: 0, transfer: 0, adjustment: 0 };
  for (const r of rows) {
    out[r.type] = r.n;
    out.all += r.n;
  }
  return out;
}

/** Jumlah semua transaksi & rentang tanggalnya (keterangan header Riwayat). */
export function historyRange(db: Db): { count: number; first: number | null; last: number | null } {
  const row = db
    .select({
      count: sql<number>`count(*)`,
      first: sql<number | null>`min(${transactions.occurredAt})`,
      last: sql<number | null>`max(${transactions.occurredAt})`,
    })
    .from(transactions)
    .where(isNull(transactions.deletedAt))
    .get();
  return { count: row?.count ?? 0, first: row?.first ?? null, last: row?.last ?? null };
}

export function getTransaction(db: Db, id: string): Transaction | undefined {
  return db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
    .get();
}

/** Hapus lunak — bisa dibatalkan dengan `restoreTransaction` (snackbar Urungkan). */
export function softDeleteTransaction(db: Db, id: string, now = Date.now()): void {
  db.update(transactions).set({ deletedAt: now, updatedAt: now }).where(eq(transactions.id, id)).run();
}

export function restoreTransaction(db: Db, id: string, now = Date.now()): void {
  db.update(transactions).set({ deletedAt: null, updatedAt: now }).where(eq(transactions.id, id)).run();
}

/** Jumlah transaksi per kategori induk dalam rentang (sheet filter kategori Riwayat). */
export function countByCategory(db: Db, from: number, to: number): Map<string, number> {
  const rows = db
    .select({ id: transactions.categoryId, n: sql<number>`count(*)` })
    .from(transactions)
    .where(and(isNull(transactions.deletedAt), gte(transactions.occurredAt, from), lt(transactions.occurredAt, to)))
    .groupBy(transactions.categoryId)
    .all();
  return new Map(rows.filter((r) => r.id).map((r) => [r.id as string, r.n]));
}
