/**
 * Membuat transaksi (Spesifikasi §8.2 validasi, §8.3 Catat Cepat).
 * Semua tulis terjadi dalam SATU transaksi SQLite sinkron.
 */
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { assets, categories, transactions, type Transaction } from '@/db/schema';
import type { Db } from '@/db/types';
import { MAX_AMOUNT, MAX_NOTE } from '@/lib/limits';
import { uuidv7 } from '@/lib/uuid';
import { upsertQuickTemplate } from '@/repositories/quickTemplates';

/** Batas nominal: 1 kuadriliun Rupiah — jauh di atas kebutuhan, aman untuk Number. */
export { MAX_AMOUNT };

export const newTransactionSchema = z
  .object({
    type: z.enum(['expense', 'income', 'transfer']),
    assetId: z.string().min(1, 'Pilih aset'),
    toAssetId: z.string().nullable().default(null),
    categoryId: z.string().nullable().default(null),
    subcategoryId: z.string().nullable().default(null),
    amount: z
      .number()
      .int('Nominal harus bilangan bulat')
      .positive('Isi nominal lebih dari Rp0')
      .max(MAX_AMOUNT, 'Nominal terlalu besar'),
    note: z.string().trim().max(MAX_NOTE, `Catatan maksimal ${MAX_NOTE} karakter`).default(''),
    occurredAt: z.number().int(),
    saveAsQuickTemplate: z.boolean().default(false),
    source: z.enum(['manual', 'quick']).default('manual'),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'transfer') {
      if (!v.toAssetId) ctx.addIssue({ code: 'custom', path: ['toAssetId'], message: 'Pilih aset tujuan' });
      else if (v.toAssetId === v.assetId)
        ctx.addIssue({ code: 'custom', path: ['toAssetId'], message: 'Aset tujuan harus berbeda dari aset asal' });
    } else if (!v.categoryId) {
      ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Pilih kategori' });
    }
  });

export type NewTransactionInput = z.input<typeof newTransactionSchema>;

export class TransactionValidationError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

type Parsed = z.output<typeof newTransactionSchema>;

function parse(input: NewTransactionInput): Parsed {
  const parsed = newTransactionSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new TransactionValidationError(issue.message, issue.path.join('.'));
  }
  return parsed.data;
}

/** Cek referensi ke aset/kategori (§8.2). Dipanggil di dalam transaksi DB. */
function resolveRefs(tx: Db, v: Parsed) {
  const isTransfer = v.type === 'transfer';
  const activeAsset = (id: string) =>
    tx
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.isArchived, false), isNull(assets.deletedAt)))
      .get();

  const asset = activeAsset(v.assetId);
  if (!asset) throw new TransactionValidationError('Aset tidak ditemukan', 'assetId');
  const toAsset = isTransfer && v.toAssetId ? activeAsset(v.toAssetId) : undefined;
  if (isTransfer && !toAsset) throw new TransactionValidationError('Aset tujuan tidak ditemukan', 'toAssetId');

  let categoryName: string | null = null;
  let subcategoryName: string | null = null;
  if (!isTransfer && v.categoryId) {
    const cat = tx.select().from(categories).where(eq(categories.id, v.categoryId)).get();
    if (!cat || cat.parentId !== null || cat.deletedAt !== null)
      throw new TransactionValidationError('Kategori tidak ditemukan', 'categoryId');
    if (cat.kind !== v.type)
      throw new TransactionValidationError(
        v.type === 'expense' ? 'Pilih kategori pengeluaran' : 'Pilih kategori pemasukan',
        'categoryId',
      );
    categoryName = cat.name;
    if (v.subcategoryId) {
      const sub = tx.select().from(categories).where(eq(categories.id, v.subcategoryId)).get();
      if (!sub || sub.parentId !== cat.id || sub.deletedAt !== null)
        throw new TransactionValidationError('Sub kategori bukan bagian dari kategori ini', 'subcategoryId');
      subcategoryName = sub.name;
    }
  }
  return { toAsset, categoryName, subcategoryName };
}

function fields(v: Parsed) {
  const isTransfer = v.type === 'transfer';
  return {
    type: v.type,
    assetId: v.assetId,
    toAssetId: isTransfer ? v.toAssetId : null,
    categoryId: isTransfer ? null : v.categoryId,
    subcategoryId: isTransfer ? null : v.subcategoryId,
    amount: v.amount,
    note: v.note,
    occurredAt: v.occurredAt,
  };
}

function maybeSaveTemplate(tx: Db, v: Parsed, row: ReturnType<typeof fields>, refs: ReturnType<typeof resolveRefs>, now: number) {
  if (!v.saveAsQuickTemplate) return;
  const label =
    v.note || refs.subcategoryName || refs.categoryName || (refs.toAsset ? `Transfer ke ${refs.toAsset.name}` : 'Transaksi');
  upsertQuickTemplate(tx, { ...row }, label, now);
}

export function createTransaction(db: Db, input: NewTransactionInput, now = Date.now()): Transaction {
  const v = parse(input);
  return db.transaction((tx) => {
    const refs = resolveRefs(tx, v);
    const row = {
      id: uuidv7(now),
      ...fields(v),
      description: '',
      flagged: false,
      source: v.source,
      importBatchId: null,
      dedupeHash: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    } satisfies Transaction;
    tx.insert(transactions).values(row).run();
    maybeSaveTemplate(tx, v, fields(v), refs, now);
    return row;
  });
}

/** Ubah transaksi (layar Ubah Transaksi). Sumber, deskripsi & data impor dipertahankan. */
export function updateTransaction(db: Db, id: string, input: NewTransactionInput, now = Date.now()): Transaction {
  const v = parse(input);
  return db.transaction((tx) => {
    const existing = tx
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, id), isNull(transactions.deletedAt)))
      .get();
    if (!existing) throw new TransactionValidationError('Transaksi tidak ditemukan');
    const refs = resolveRefs(tx, v);
    const patch = { ...fields(v), updatedAt: now };
    tx.update(transactions).set(patch).where(eq(transactions.id, id)).run();
    maybeSaveTemplate(tx, v, fields(v), refs, now);
    return { ...existing, ...patch };
  });
}
