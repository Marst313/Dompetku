/**
 * Ringkasan untuk Beranda (§7 StatsService.summary, AssetService.summary).
 * Transfer & adjustment TIDAK dihitung sebagai pemasukan/pengeluaran.
 */
import { and, gte, inArray, isNull, lt, sql } from 'drizzle-orm';

import { transactions } from '@/db/schema';
import { assetOverview } from '@/services/assets';
import type { Db } from '@/db/types';

export function incomeExpense(
  db: Db,
  from: number,
  to: number,
  categoryIds: string[] = [],
): { income: number; expense: number } {
  const where = [isNull(transactions.deletedAt), gte(transactions.occurredAt, from), lt(transactions.occurredAt, to)];
  if (categoryIds.length) where.push(inArray(transactions.categoryId, categoryIds));
  const row = db
    .select({
      income: sql<number>`coalesce(sum(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} END), 0)`,
      expense: sql<number>`coalesce(sum(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} END), 0)`,
    })
    .from(transactions)
    .where(and(...where))
    .get();
  return { income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

/**
 * Total saldo semua aset aktif (§8.1 dijumlah) + jumlah aset aktif.
 * Aset emas dinilai dengan harga buyback terakhir bila ada (§8.4).
 */
export function assetsSummary(db: Db): { total: number; count: number } {
  const { total, count } = assetOverview(db);
  return { total, count };
}

export type DayTotals = { income: number; expense: number; count: number };

/** Total per hari WIB (`YYYY-MM-DD`) dalam [from, to) — bahan semua grafik Statistik (§7). */
export function dailyTotals(db: Db, from: number, to: number): Map<string, DayTotals> {
  const rows = db.all<{ day: string; income: number; expense: number; n: number }>(sql`
    SELECT strftime('%Y-%m-%d', occurred_at / 1000, 'unixepoch', '+7 hours') AS day,
           coalesce(sum(CASE WHEN type = 'income' THEN amount END), 0) AS income,
           coalesce(sum(CASE WHEN type = 'expense' THEN amount END), 0) AS expense,
           count(*) AS n
    FROM transactions
    WHERE deleted_at IS NULL AND occurred_at >= ${from} AND occurred_at < ${to}
    GROUP BY day
  `);
  return new Map(rows.map((r) => [r.day, { income: r.income, expense: r.expense, count: r.n }]));
}

/** Total per hari WIB untuk SATU kategori induk (grafik halaman detail kategori). */
export function categoryDailyTotals(db: Db, categoryId: string, from: number, to: number): Map<string, DayTotals> {
  const rows = db.all<{ day: string; income: number; expense: number; n: number }>(sql`
    SELECT strftime('%Y-%m-%d', occurred_at / 1000, 'unixepoch', '+7 hours') AS day,
           coalesce(sum(CASE WHEN type = 'income' THEN amount END), 0) AS income,
           coalesce(sum(CASE WHEN type = 'expense' THEN amount END), 0) AS expense,
           count(*) AS n
    FROM transactions
    WHERE deleted_at IS NULL AND category_id = ${categoryId} AND occurred_at >= ${from} AND occurred_at < ${to}
    GROUP BY day
  `);
  return new Map(rows.map((r) => [r.day, { income: r.income, expense: r.expense, count: r.n }]));
}

/** Transaksi pertama suatu kategori (batas awal jendela grafik detail kategori). */
export function categoryFirstAt(db: Db, categoryId: string): number | null {
  return (
    db.get<{ first: number | null }>(
      sql`SELECT min(occurred_at) AS first FROM transactions WHERE deleted_at IS NULL AND category_id = ${categoryId}`,
    )?.first ?? null
  );
}

export type CategoryShare = {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  count: number;
  /** Persentase dari total jenis yang sama (0–100). */
  percent: number;
};

/** Total per kategori dalam [from, to), terbesar dulu (§7 StatsService.byCategory). */
export function categoryBreakdown(
  db: Db,
  from: number,
  to: number,
  kind: 'expense' | 'income' = 'expense',
  /** Batasi ke kategori tertentu (filter Riwayat). Kosong = semua. */
  categoryIds: string[] = [],
): CategoryShare[] {
  const only = categoryIds.length
    ? sql`AND c.id IN (${sql.join(
        categoryIds.map((id) => sql`${id}`),
        sql`, `,
      )})`
    : sql``;
  const rows = db.all<{ id: string; name: string; icon: string; color: string; amount: number; n: number }>(sql`
    SELECT c.id, c.name, c.icon, c.color, sum(t.amount) AS amount, count(*) AS n
    FROM transactions t JOIN categories c ON c.id = t.category_id
    WHERE t.deleted_at IS NULL AND t.type = ${kind} AND t.occurred_at >= ${from} AND t.occurred_at < ${to} ${only}
    GROUP BY c.id
    ORDER BY amount DESC
  `);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return rows.map((r) => ({
    categoryId: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    amount: r.amount,
    count: r.n,
    percent: total ? (r.amount / total) * 100 : 0,
  }));
}

export type SubcategoryShare = {
  /** null = transaksi tanpa sub kategori. */
  subcategoryId: string | null;
  name: string | null;
  amount: number;
  count: number;
  percent: number;
};

/** Rincian satu kategori per sub kategori dalam [from, to), terbesar dulu (sheet rincian 06). */
export function subcategoryBreakdown(db: Db, categoryId: string, from: number, to: number): SubcategoryShare[] {
  const rows = db.all<{ id: string | null; name: string | null; amount: number; n: number }>(sql`
    SELECT s.id, s.name, sum(t.amount) AS amount, count(*) AS n
    FROM transactions t LEFT JOIN categories s ON s.id = t.subcategory_id
    WHERE t.deleted_at IS NULL AND t.type IN ('expense', 'income') AND t.category_id = ${categoryId}
      AND t.occurred_at >= ${from} AND t.occurred_at < ${to}
    GROUP BY s.id
    ORDER BY amount DESC
  `);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return rows.map((r) => ({
    subcategoryId: r.id,
    name: r.name,
    amount: r.amount,
    count: r.n,
    percent: total ? (r.amount / total) * 100 : 0,
  }));
}
