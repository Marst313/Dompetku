/**
 * 03 Tambah Transaksi. Parameter opsional:
 * - `template=<id>[&amount=…]`: isi dari template Catat Cepat (link "Ubah detail" di sheet 02).
 * - `preview=figma&type=…` (hanya dev): isi persis seperti frame Figma untuk QA visual.
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { db } from '@/db/client';
import { TransactionFormScreen } from '@/features/transaction-form/TransactionFormScreen';
import type { FormInitial, FormType } from '@/features/transaction-form/useTransactionForm';
import { fromWibParts } from '@/lib/date';
import { getQuickTemplate } from '@/repositories/quickTemplates';

const FIGMA_PREVIEW: FormInitial = {
  amount: 45_000,
  categoryName: 'Makanan',
  subcategoryName: 'Makan',
  note: 'Makan siang dan malam',
  occurredAt: fromWibParts(2026, 10, 25, 12, 30),
  saveAsQuick: true,
};

export default function TambahTransaksiScreen() {
  const params = useLocalSearchParams<{ preview?: string; type?: FormType; template?: string; amount?: string; asset?: string }>();
  const isPreview = __DEV__ && params.preview === 'figma';

  const [initial] = useState<FormInitial | undefined>(() => {
    if (isPreview) return { ...FIGMA_PREVIEW, type: params.type ?? 'expense' };
    if (params.template) {
      const t = getQuickTemplate(db, params.template);
      if (t && t.type !== 'adjustment')
        return {
          type: t.type,
          amount: params.amount ? Number(params.amount) || t.defaultAmount : t.defaultAmount,
          note: t.note,
          assetId: t.assetId,
          toAssetId: t.toAssetId,
          categoryId: t.categoryId,
          subcategoryId: t.subcategoryId,
        };
    }
    // `?type=income|transfer` (mis. dari Kategori · Pemasukan / Aset) & `?asset=<id>` (dari detail aset).
    const type = params.type === 'income' || params.type === 'transfer' ? params.type : undefined;
    if (type || params.asset) return { type, assetId: params.asset };
    return undefined;
  });

  return <TransactionFormScreen title="Tambah Transaksi" initial={initial} autoFocus={!isPreview} />;
}
