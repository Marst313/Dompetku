/**
 * Isi bottom sheet layar Tambah/Ubah Transaksi: pilih aset, aset baru, tanggal (iOS), catatan, sub kategori baru.
 * Satu <BottomSheet> di layar; isinya diganti sesuai `sheet` (lihat pickers.tsx).
 */
import { db } from '@/db/client';
import { AssetList, DateTimeForm, TextFieldForm } from '@/features/transaction-form/pickers';
import type { useTransactionForm } from '@/features/transaction-form/useTransactionForm';
import { MAX_NAME, MAX_NOTE } from '@/lib/limits';
import { userMessage } from '@/lib/safely';
import { AssetError, createAsset } from '@/repositories/assets';
import { categoryLabel, CategoryError, createSubcategory } from '@/repositories/categories';
import { noteSuggestions } from '@/repositories/transactions';

export type TransactionSheet = 'asset' | 'toAsset' | 'newAsset' | 'newToAsset' | 'date' | 'note' | 'newSub';

export const SHEET_TITLE: Record<TransactionSheet, string> = {
  asset: 'Pilih aset',
  toAsset: 'Ke aset',
  newAsset: 'Aset baru',
  newToAsset: 'Aset baru',
  date: 'Tanggal',
  note: 'Catatan',
  newSub: 'Sub kategori baru',
};

type Props = {
  sheet: TransactionSheet;
  /** Berubah tiap sheet dibuka → form di dalamnya mulai dari nilai awal lagi. */
  sheetKey: number;
  form: ReturnType<typeof useTransactionForm>;
  onOpen: (s: TransactionSheet) => void;
  onClose: () => void;
};

export function TransactionSheetContent({ sheet, sheetKey, form: f, onOpen, onClose }: Props) {
  /** Simpan lalu tutup; kembalikan pesan error (domain) agar tampil di form, atau null bila berhasil. */
  const attempt = (fn: () => void, fallback: string): string | null => {
    try {
      fn();
      onClose();
      return null;
    } catch (e) {
      return userMessage(e, [AssetError, CategoryError], fallback);
    }
  };

  switch (sheet) {
    case 'asset':
    case 'toAsset': {
      const from = sheet === 'asset';
      return (
        <AssetList
          assets={from ? f.assetList : f.toCandidates}
          selectedId={from ? f.asset?.id : f.toAsset?.id}
          onSelect={(id) => {
            if (from) f.setAssetId(id);
            else f.setToAssetId(id);
            onClose();
          }}
          onAddNew={() => onOpen(from ? 'newAsset' : 'newToAsset')}
        />
      );
    }
    case 'newAsset':
    case 'newToAsset':
      return (
        <TextFieldForm
          key={sheetKey}
          label="Nama aset"
          placeholder="mis. BRI, Mandiri, GoPay"
          maxLength={MAX_NAME}
          submitLabel="Tambah aset"
          onSubmit={(name) =>
            attempt(() => {
              const a = createAsset(db, name);
              if (sheet === 'newAsset') f.setAssetId(a.id);
              else f.setToAssetId(a.id);
            }, 'Aset belum bisa ditambahkan')
          }
        />
      );
    case 'date':
      return (
        <DateTimeForm
          key={sheetKey}
          value={f.occurredAt}
          onSubmit={(ms) => {
            f.setOccurredAt(ms);
            onClose();
          }}
        />
      );
    case 'note':
      return (
        <TextFieldForm
          key={sheetKey}
          label="Catatan"
          initial={f.note}
          placeholder="mis. Makan siang dan malam"
          maxLength={MAX_NOTE}
          submitLabel="Simpan catatan"
          allowEmpty
          suggest={(q) => noteSuggestions(db, { q, type: f.type })}
          onSubmit={(v) => {
            f.setNote(v);
            onClose();
            return null;
          }}
        />
      );
    case 'newSub':
      return (
        <TextFieldForm
          key={sheetKey}
          label={`Nama sub kategori · ${f.category ? categoryLabel(f.category) : ''}`}
          placeholder="mis. Kopi"
          maxLength={MAX_NAME}
          submitLabel="Tambah sub kategori"
          onSubmit={(name) => {
            const parent = f.category;
            if (!parent) return 'Pilih kategori dulu';
            return attempt(() => f.toggleSubcategory(createSubcategory(db, parent.id, name).id), 'Sub kategori belum bisa ditambahkan');
          }}
        />
      );
  }
}
