import { useMemo, useState } from 'react';

import { db } from '@/db/client';
import type { Asset, Category, CategoryKind, Transaction } from '@/db/schema';
import { useDbQuery } from '@/db/useDbQuery';
import { PREF, prefs } from '@/lib/prefs';
import { activeAssetsQuery, assetBalance } from '@/repositories/assets';
import { activeCategoriesQuery, buildCategoryTree, type CategoryNode } from '@/repositories/categories';
import { createTransaction, updateTransaction } from '@/services/transactions';

export type FormType = 'expense' | 'income' | 'transfer';

/** Nilai awal: dari transaksi yang diubah, template Catat Cepat, atau fixture pratinjau (nama). */
export type FormInitial = {
  type?: FormType;
  amount?: number;
  note?: string;
  occurredAt?: number;
  saveAsQuick?: boolean;
  assetId?: string | null;
  toAssetId?: string | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  /** Pratinjau desain: cari kategori/sub berdasarkan nama. */
  categoryName?: string;
  subcategoryName?: string;
};

/** Pilihan pengguna; null = belum memilih (pakai default yang dihitung). */
type Choice = { categoryId: string | null; subcategoryId: string | null };

const pickExisting = <T extends { id: string }>(list: T[], id: string | null | undefined): T | undefined =>
  id ? list.find((x) => x.id === id) : undefined;

const kindOf = (t: FormType): CategoryKind => (t === 'income' ? 'income' : 'expense');

function initialChoices(initial: FormInitial): Record<CategoryKind, Choice> {
  const out: Record<CategoryKind, Choice> = {
    expense: { categoryId: null, subcategoryId: null },
    income: { categoryId: null, subcategoryId: null },
  };
  const type = initial.type ?? 'expense';
  if (type === 'transfer') return out;
  const k = kindOf(type);
  let categoryId = initial.categoryId ?? null;
  let subcategoryId = initial.subcategoryId ?? null;
  if (!categoryId && initial.categoryName) {
    const tree = buildCategoryTree(activeCategoriesQuery(db, k).all());
    const cat = tree.find((c) => c.name === initial.categoryName);
    categoryId = cat?.id ?? null;
    subcategoryId = cat?.children.find((c) => c.name === initial.subcategoryName)?.id ?? null;
  }
  out[k] = { categoryId, subcategoryId };
  return out;
}

/** Pengaruh sebuah transaksi pada saldo satu aset (§8.1). */
function effectOn(assetId: string, t: Pick<Transaction, 'type' | 'amount' | 'assetId' | 'toAssetId'>): number {
  if (t.type === 'transfer') return (t.toAssetId === assetId ? t.amount : 0) - (t.assetId === assetId ? t.amount : 0);
  if (t.assetId !== assetId) return 0;
  return t.type === 'expense' ? -t.amount : t.amount;
}

/**
 * State & aturan layar Tambah/Ubah Transaksi (§9 perilaku penting):
 * - kategori terakhir per jenis jadi default; aset terakhir jadi default
 * - Simpan aktif bila nominal > 0 dan kategori (atau aset tujuan, untuk transfer) terisi
 */
export function useTransactionForm(initial: FormInitial = {}, editing?: Transaction) {
  const [type, setType] = useState<FormType>(initial.type ?? 'expense');
  const [amount, setAmount] = useState(initial.amount ?? 0);
  const [choice, setChoice] = useState(() => initialChoices(initial));
  const [assetId, setAssetId] = useState<string | null>(initial.assetId ?? null);
  const [toAssetId, setToAssetId] = useState<string | null>(initial.toAssetId ?? null);
  const [occurredAt, setOccurredAt] = useState(() => initial.occurredAt ?? Date.now());
  const [note, setNote] = useState(initial.note ?? '');
  const [saveAsQuick, setSaveAsQuick] = useState(initial.saveAsQuick ?? false);

  const kind = kindOf(type);
  // Kategori transaksi yang sedang diubah tetap tampil walau sudah diarsipkan (agar tidak berganti diam-diam).
  const keep = [editing?.categoryId, editing?.subcategoryId].filter((x): x is string => !!x);
  const tree = useDbQuery(
    () => buildCategoryTree(activeCategoriesQuery(db, kind, keep).all()),
    ['categories'],
    [kind, keep.join()],
  );
  const assetList: Asset[] = useDbQuery(() => activeAssetsQuery(db).all(), ['assets'], []);

  // ── nilai efektif (pilihan → terakhir dipakai → pertama di daftar) ──
  const current = choice[kind];
  const category: CategoryNode | undefined =
    pickExisting(tree, current.categoryId) ?? pickExisting(tree, prefs.get(PREF.lastCategory(kind))) ?? tree[0];
  const subcategory: Category | undefined =
    category && current.categoryId === category.id ? pickExisting(category.children, current.subcategoryId) : undefined;

  const asset = pickExisting(assetList, assetId) ?? pickExisting(assetList, prefs.get(PREF.lastAsset)) ?? assetList[0];
  const toCandidates = assetList.filter((a) => a.id !== asset?.id);
  const toAsset =
    pickExisting(toCandidates, toAssetId) ?? pickExisting(toCandidates, prefs.get(PREF.lastToAsset)) ?? toCandidates[0];

  const isTransfer = type === 'transfer';
  const canSave = amount > 0 && !!asset && (isTransfer ? !!toAsset : !!category);

  // Peringatan saldo negatif (§8.2). Saat mengubah, pengaruh versi lama dikeluarkan dulu.
  const balanceVersion = useDbQuery(() => Date.now(), ['transactions'], []);
  const balanceAfter = useMemo(() => {
    if (!asset || type === 'income' || amount <= 0) return null;
    const base = assetBalance(db, asset.id) - (editing ? effectOn(asset.id, editing) : 0);
    const after = base - amount;
    return after < 0 ? after : null;
  }, [asset, type, amount, editing, balanceVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectCategory = (id: string) =>
    setChoice((c) => ({ ...c, [kind]: { categoryId: id, subcategoryId: null } }));

  const toggleSubcategory = (id: string) => {
    if (!category) return;
    setChoice((c) => ({
      ...c,
      [kind]: { categoryId: category.id, subcategoryId: subcategory?.id === id ? null : id },
    }));
  };

  const save = () => {
    if (!canSave || !asset) return null;
    const input = {
      type,
      assetId: asset.id,
      toAssetId: isTransfer ? (toAsset?.id ?? null) : null,
      categoryId: isTransfer ? null : (category?.id ?? null),
      subcategoryId: isTransfer ? null : (subcategory?.id ?? null),
      amount,
      note,
      occurredAt,
      saveAsQuickTemplate: saveAsQuick,
    };
    const tx = editing ? updateTransaction(db, editing.id, input) : createTransaction(db, input);
    prefs.set(PREF.lastAsset, asset.id);
    if (isTransfer) prefs.set(PREF.lastToAsset, toAsset?.id ?? null);
    else if (category) prefs.set(PREF.lastCategory(kind), category.id);
    return tx;
  };

  return {
    type,
    setType,
    amount,
    setAmount,
    tree,
    category,
    subcategory,
    selectCategory,
    toggleSubcategory,
    assetList,
    asset,
    setAssetId,
    toCandidates,
    toAsset,
    setToAssetId,
    occurredAt,
    setOccurredAt,
    note,
    setNote,
    saveAsQuick,
    setSaveAsQuick,
    balanceAfter,
    canSave,
    save,
  };
}
