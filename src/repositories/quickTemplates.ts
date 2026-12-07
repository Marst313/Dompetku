import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { alias, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

import { assets, categories, quickTemplates, transactions, type QuickTemplate, type TransactionType } from '@/db/schema';
import type { Db } from '@/db/types';
import { uuidv7 } from '@/lib/uuid';

export type TemplateSource = {
  type: TransactionType;
  assetId: string;
  toAssetId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  note: string;
  amount: number;
};

const eqOrNull = (col: AnySQLiteColumn, v: string | null): SQL =>
  v === null ? isNull(col) : eq(col, v);

/**
 * Upsert template Catat Cepat berdasarkan (type, aset, aset tujuan, kategori, sub, catatan) — §8.3.
 * Nominal terakhir menjadi `default_amount`. Dipanggil di dalam transaksi DB yang sama.
 */
export function upsertQuickTemplate(db: Db, src: TemplateSource, label: string, now = Date.now()): QuickTemplate {
  const existing = db
    .select()
    .from(quickTemplates)
    .where(
      and(
        eq(quickTemplates.type, src.type),
        eq(quickTemplates.assetId, src.assetId),
        eqOrNull(quickTemplates.toAssetId, src.toAssetId),
        eqOrNull(quickTemplates.categoryId, src.categoryId),
        eqOrNull(quickTemplates.subcategoryId, src.subcategoryId),
        sql`lower(${quickTemplates.note}) = lower(${src.note})`,
        isNull(quickTemplates.deletedAt),
      ),
    )
    .get();

  if (existing) {
    const patch = {
      defaultAmount: src.amount,
      useCount: existing.useCount + 1,
      lastUsedAt: now,
      updatedAt: now,
    };
    db.update(quickTemplates).set(patch).where(eq(quickTemplates.id, existing.id)).run();
    return { ...existing, ...patch };
  }

  const row = {
    id: uuidv7(now),
    label,
    type: src.type,
    assetId: src.assetId,
    toAssetId: src.toAssetId,
    categoryId: src.categoryId,
    subcategoryId: src.subcategoryId,
    note: src.note,
    defaultAmount: src.amount,
    useCount: 1,
    lastUsedAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  } satisfies QuickTemplate;
  db.insert(quickTemplates).values(row).run();
  return row;
}

export type QuickTemplateItem = QuickTemplate & {
  categoryIcon: string | null;
  categoryColor: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  assetName: string | null;
  toAssetName: string | null;
};

const sub = alias(categories, 'sub');
const toAcc = alias(assets, 'to_acc');

/** Template teratas untuk chip Beranda (§8.3: maksimal 8) — paling sering lalu paling baru dipakai. */
export function topQuickTemplates(db: Db, limit = 8): QuickTemplateItem[] {
  return db
    .select({
      template: quickTemplates,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
      categoryName: categories.name,
      subcategoryName: sub.name,
      assetName: assets.name,
      toAssetName: toAcc.name,
    })
    .from(quickTemplates)
    .leftJoin(categories, eq(categories.id, quickTemplates.categoryId))
    .leftJoin(sub, eq(sub.id, quickTemplates.subcategoryId))
    .leftJoin(assets, eq(assets.id, quickTemplates.assetId))
    .leftJoin(toAcc, eq(toAcc.id, quickTemplates.toAssetId))
    .where(isNull(quickTemplates.deletedAt))
    .orderBy(desc(quickTemplates.useCount), desc(quickTemplates.lastUsedAt))
    .limit(limit)
    .all()
    .map(({ template, ...rest }) => ({ ...template, ...rest }));
}

/** Keterangan template: `Transportasi › Bensin · Tunai` / `Tunai → BCA`. */
export function templateMeta(t: QuickTemplateItem): string {
  if (t.type === 'transfer') return `${t.assetName ?? '—'} → ${t.toAssetName ?? '—'}`;
  const cat = t.categoryName ? (t.subcategoryName ? `${t.categoryName} › ${t.subcategoryName}` : t.categoryName) : '';
  return [cat, t.assetName].filter(Boolean).join(' · ');
}

export function getQuickTemplate(db: Db, id: string): QuickTemplate | undefined {
  return db
    .select()
    .from(quickTemplates)
    .where(and(eq(quickTemplates.id, id), isNull(quickTemplates.deletedAt)))
    .get();
}

/** Semua template aktif (layar Atur Catat Cepat). */
export function listQuickTemplates(db: Db): QuickTemplateItem[] {
  return topQuickTemplates(db, 1000);
}

/** Transaksi yang "sama" dengan template: jenis, aset, tujuan, kategori, sub, dan catatan. */
function matchesTemplate(t: QuickTemplate): SQL {
  const eqNull = (col: AnySQLiteColumn, v: string | null) => (v === null ? isNull(col) : eq(col, v));
  return and(
    isNull(transactions.deletedAt),
    eq(transactions.type, t.type),
    eq(transactions.assetId, t.assetId),
    eqNull(transactions.toAssetId, t.toAssetId),
    eqNull(transactions.categoryId, t.categoryId),
    eqNull(transactions.subcategoryId, t.subcategoryId),
    sql`lower(${transactions.note}) = lower(${t.note})`,
  )!;
}

export type TemplateHistory = {
  last: number | null;
  frequent: { amount: number; count: number } | null;
  /** Saran nominal: `limit` nominal paling sering, ditampilkan urut naik (seperti Figma 20rb · 22rb · 24rb). */
  suggestions: number[];
};

/** Riwayat nominal template (sheet Catat Cepat: "Terakhir … · paling sering … (n×)"). */
export function templateHistory(db: Db, t: QuickTemplate, limit = 6): TemplateHistory {
  const last = db
    .select({ amount: transactions.amount })
    .from(transactions)
    .where(matchesTemplate(t))
    .orderBy(desc(transactions.occurredAt))
    .get();
  const freq = db
    .select({ amount: transactions.amount, count: sql<number>`count(*)`, latest: sql<number>`max(${transactions.occurredAt})` })
    .from(transactions)
    .where(matchesTemplate(t))
    .groupBy(transactions.amount)
    .orderBy(desc(sql`count(*)`), desc(sql`max(${transactions.occurredAt})`))
    .limit(limit)
    .all();
  return {
    last: last?.amount ?? null,
    frequent: freq[0] ? { amount: freq[0].amount, count: freq[0].count } : null,
    suggestions: freq.map((f) => f.amount).sort((a, b) => a - b),
  };
}

/** Nilai statistik template sebelum dipakai — untuk Urungkan. */
export type TemplateStats = Pick<QuickTemplate, 'defaultAmount' | 'useCount' | 'lastUsedAt'>;

/** Catat pemakaian template (§8.3): `use_count++`, `default_amount` = nominal terakhir. */
export function recordTemplateUse(db: Db, id: string, amount: number, now = Date.now()): TemplateStats | null {
  const t = db.select().from(quickTemplates).where(eq(quickTemplates.id, id)).get();
  if (!t) return null;
  db.update(quickTemplates)
    .set({ defaultAmount: amount, useCount: t.useCount + 1, lastUsedAt: now, updatedAt: now })
    .where(eq(quickTemplates.id, id))
    .run();
  return { defaultAmount: t.defaultAmount, useCount: t.useCount, lastUsedAt: t.lastUsedAt };
}

export function restoreTemplateStats(db: Db, id: string, stats: TemplateStats, now = Date.now()) {
  db.update(quickTemplates).set({ ...stats, updatedAt: now }).where(eq(quickTemplates.id, id)).run();
}

export function renameQuickTemplate(db: Db, id: string, rawLabel: string, now = Date.now()): string | null {
  const label = rawLabel.trim().replace(/\s+/g, ' ');
  if (!label) return 'Nama belum diisi';
  if (label.length > 30) return 'Nama maksimal 30 karakter';
  db.update(quickTemplates).set({ label, updatedAt: now }).where(eq(quickTemplates.id, id)).run();
  return null;
}

export function deleteQuickTemplate(db: Db, id: string, now = Date.now()) {
  db.update(quickTemplates).set({ deletedAt: now, updatedAt: now }).where(eq(quickTemplates.id, id)).run();
}

export function restoreQuickTemplate(db: Db, id: string, now = Date.now()) {
  db.update(quickTemplates).set({ deletedAt: null, updatedAt: now }).where(eq(quickTemplates.id, id)).run();
}
