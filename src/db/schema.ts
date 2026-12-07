/**
 * Skema SQLite Dompetku (Spesifikasi §5 + §15.1).
 *
 * Aturan:
 * - Nominal = INTEGER Rupiah. Gram emas = INTEGER miligram.
 * - Waktu = INTEGER epoch milidetik (UTC); tampilan memakai Asia/Jakarta.
 * - ID = UUID v7 (TEXT).
 * - Setiap tabel punya created_at, updated_at, deleted_at (soft delete).
 */
import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
};

export const ASSET_TYPES = ['cash', 'bank', 'gold', 'money_market', 'stock', 'other'] as const;
export const CATEGORY_KINDS = ['expense', 'income'] as const;
export const TRANSACTION_TYPES = ['expense', 'income', 'transfer', 'adjustment'] as const;
export const TRANSACTION_SOURCES = ['manual', 'quick', 'import'] as const;
export const GOLD_SIDES = ['buy', 'sell'] as const;
/** `trade` = beli/jual sungguhan · `correction` = koreksi saldo gram agar sama dengan aplikasi Pegadaian. */
export const GOLD_LOT_KINDS = ['trade', 'correction'] as const;

export type AssetType = (typeof ASSET_TYPES)[number];
export type CategoryKind = (typeof CATEGORY_KINDS)[number];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];
export type GoldSide = (typeof GOLD_SIDES)[number];
export type GoldLotKind = (typeof GOLD_LOT_KINDS)[number];

export const assets = sqliteTable(
  'assets',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    type: text('type', { enum: ASSET_TYPES }).notNull(),
    openingBalance: integer('opening_balance').notNull().default(0),
    icon: text('icon'),
    color: text('color'),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex('assets_name_unique').on(sql`lower(${t.name})`)],
);

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    parentId: text('parent_id'),
    name: text('name').notNull(),
    /** Label pendek untuk tile (Figma: "Transport", "Sosial", "Bulanan"). null = pakai `name`. */
    shortName: text('short_name'),
    /** Emoji dari Excel; dipertahankan untuk ekspor/impor ulang. */
    emoji: text('emoji').notNull().default('📦'),
    /** Kunci ikon (`IconName`) dan warna kategori (`CategoryColor`) sesuai Figma. */
    icon: text('icon').notNull().default('other'),
    color: text('color').notNull().default('slate'),
    kind: text('kind', { enum: CATEGORY_KINDS }).notNull(),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    // Unik: (parent_id, lower(name)). NULL tidak dianggap sama oleh SQLite,
    // jadi kategori induk diberi index parsial tersendiri per `kind`.
    uniqueIndex('categories_root_name_unique')
      .on(t.kind, sql`lower(${t.name})`)
      .where(sql`${t.parentId} IS NULL`),
    uniqueIndex('categories_child_name_unique')
      .on(t.parentId, sql`lower(${t.name})`)
      .where(sql`${t.parentId} IS NOT NULL`),
    index('categories_parent_idx').on(t.parentId),
  ],
);

export const importBatches = sqliteTable('import_batches', {
  id: text('id').primaryKey(),
  fileName: text('file_name').notNull(),
  totalRows: integer('total_rows').notNull().default(0),
  validRows: integer('valid_rows').notNull().default(0),
  failedRows: integer('failed_rows').notNull().default(0),
  duplicateRows: integer('duplicate_rows').notNull().default(0),
  committedAt: integer('committed_at'),
  undoneAt: integer('undone_at'),
  ...timestamps,
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id),
    toAssetId: text('to_asset_id').references(() => assets.id),
    categoryId: text('category_id').references(() => categories.id),
    subcategoryId: text('subcategory_id').references(() => categories.id),
    amount: integer('amount').notNull(),
    note: text('note').notNull().default(''),
    description: text('description').notNull().default(''),
    flagged: integer('flagged', { mode: 'boolean' }).notNull().default(false),
    occurredAt: integer('occurred_at').notNull(),
    source: text('source', { enum: TRANSACTION_SOURCES }).notNull().default('manual'),
    importBatchId: text('import_batch_id').references(() => importBatches.id),
    dedupeHash: text('dedupe_hash'),
    ...timestamps,
  },
  (t) => [
    index('transactions_occurred_idx').on(sql`${t.occurredAt} DESC`),
    index('transactions_category_idx').on(t.categoryId, t.occurredAt),
    index('transactions_asset_idx').on(t.assetId, t.occurredAt),
    index('transactions_dedupe_idx').on(t.dedupeHash),
    index('transactions_batch_idx').on(t.importBatchId),
    // amount > 0, kecuali adjustment (boleh negatif, tidak boleh 0).
    check(
      'transactions_amount_check',
      sql`(${t.type} = 'adjustment' AND ${t.amount} <> 0) OR ${t.amount} > 0`,
    ),
    check(
      'transactions_transfer_check',
      sql`${t.type} <> 'transfer' OR (${t.toAssetId} IS NOT NULL AND ${t.toAssetId} <> ${t.assetId})`,
    ),
    check(
      'transactions_category_check',
      sql`${t.type} NOT IN ('expense', 'income') OR ${t.categoryId} IS NOT NULL`,
    ),
  ],
);

export const quickTemplates = sqliteTable(
  'quick_templates',
  {
    id: text('id').primaryKey(),
    label: text('label').notNull(),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id),
    toAssetId: text('to_asset_id').references(() => assets.id),
    categoryId: text('category_id').references(() => categories.id),
    subcategoryId: text('subcategory_id').references(() => categories.id),
    note: text('note').notNull().default(''),
    defaultAmount: integer('default_amount').notNull().default(0),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: integer('last_used_at'),
    ...timestamps,
  },
  (t) => [index('quick_templates_rank_idx').on(t.useCount, t.lastUsedAt)],
);

/** Aset bertipe `gold` + penyedianya. Gram & modal dihitung dari gold_lots (§15.1). */
export const goldHoldings = sqliteTable('gold_holdings', {
  assetId: text('asset_id')
    .primaryKey()
    .references(() => assets.id),
  provider: text('provider').notNull().default('pegadaian_digital'),
  ...timestamps,
});

/**
 * Satu baris per beli/jual emas: Rupiah DAN gram disimpan terpisah (§15.1).
 * Hasil impor bisa belum lengkap (Rp tanpa gram atau sebaliknya) → salah satu bernilai 0
 * dan masuk daftar "Perlu dilengkapi" (diisi di layar Emas).
 */
export const goldLots = sqliteTable(
  'gold_lots',
  {
    id: text('id').primaryKey(),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id),
    side: text('side', { enum: GOLD_SIDES }).notNull(),
    kind: text('kind', { enum: GOLD_LOT_KINDS }).notNull().default('trade'),
    /** true = dianggap lengkap walau Rp/gram kosong ("sudah tercatat di baris lain"). */
    reviewed: integer('reviewed', { mode: 'boolean' }).notNull().default(false),
    occurredAt: integer('occurred_at').notNull(),
    /** Rupiah dibayar / diterima (0 = belum diketahui). */
    amount: integer('amount').notNull(),
    /** Gram × 1000 (0 = belum diketahui). */
    milligrams: integer('milligrams').notNull(),
    /** Turunan amount/gram; 0 bila belum lengkap. */
    pricePerGram: integer('price_per_gram').notNull(),
    note: text('note').notNull().default(''),
    transactionId: text('transaction_id').references(() => transactions.id),
    importBatchId: text('import_batch_id').references(() => importBatches.id),
    ...timestamps,
  },
  (t) => [
    index('gold_lots_asset_idx').on(t.assetId, t.occurredAt),
    index('gold_lots_batch_idx').on(t.importBatchId),
    check(
      'gold_lots_values_check',
      sql`${t.amount} >= 0 AND ${t.milligrams} >= 0 AND (${t.amount} > 0 OR ${t.milligrams} > 0)`,
    ),
  ],
);

export const goldPrices = sqliteTable('gold_prices', {
  priceDate: text('price_date').primaryKey(), // YYYY-MM-DD (WIB)
  buyPricePerGram: integer('buy_price_per_gram'),
  buybackPricePerGram: integer('buyback_price_per_gram').notNull(),
  source: text('source').notNull(), // auto:<provider> | manual
  fetchedAt: integer('fetched_at').notNull(),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type QuickTemplate = typeof quickTemplates.$inferSelect;
export type GoldLot = typeof goldLots.$inferSelect;
export type GoldPrice = typeof goldPrices.$inferSelect;
export type ImportBatch = typeof importBatches.$inferSelect;
