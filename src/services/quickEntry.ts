/**
 * Catat Cepat (§8.3): simpan transaksi dari template dengan satu ketukan.
 * Transaksi (source = quick) & statistik template ditulis dalam satu transaksi DB.
 */
import type { QuickTemplate, Transaction } from '@/db/schema';
import type { Db } from '@/db/types';
import { softDeleteTransaction } from '@/repositories/transactions';
import { recordTemplateUse, restoreTemplateStats, type TemplateStats } from '@/repositories/quickTemplates';
import { createTransaction, TransactionValidationError } from '@/services/transactions';

export type QuickEntryResult = { transaction: Transaction; previous: TemplateStats };

export function saveQuickEntry(
  db: Db,
  template: QuickTemplate,
  amount: number,
  occurredAt: number,
  now = Date.now(),
): QuickEntryResult {
  if (template.type === 'adjustment') throw new TransactionValidationError('Template ini tidak bisa dipakai');
  return db.transaction((tx) => {
    const transaction = createTransaction(
      tx,
      {
        type: template.type as 'expense' | 'income' | 'transfer',
        assetId: template.assetId,
        toAssetId: template.toAssetId,
        categoryId: template.categoryId,
        subcategoryId: template.subcategoryId,
        amount,
        note: template.note,
        occurredAt,
        source: 'quick',
      },
      now,
    );
    const previous = recordTemplateUse(tx, template.id, amount, now);
    if (!previous) throw new TransactionValidationError('Template tidak ditemukan');
    return { transaction, previous };
  });
}

/** Urungkan Catat Cepat: hapus transaksinya & kembalikan statistik template. */
export function undoQuickEntry(db: Db, templateId: string, result: QuickEntryResult, now = Date.now()) {
  db.transaction((tx) => {
    softDeleteTransaction(tx, result.transaction.id, now);
    restoreTemplateStats(tx, templateId, result.previous, now);
  });
}
