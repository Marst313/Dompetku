/** Serial Excel untuk 1970-01-01 (Excel menghitung hari sejak 1899-12-30). */
export const EXCEL_EPOCH_DAYS = 25569;

/** Format file Excel Dompetku — 12 kolom, urutan wajib saat ekspor (§6.1). */
export const EXCEL_COLUMNS = [
  'Tanggal',
  'Aset',
  'Kategori',
  'Sub kategori',
  'Catatan',
  'IDR',
  'Pendapatan/Pengeluaran',
  'Menandai',
  'Deskripsi',
  'Total',
  'Mata uang',
  'Aset',
] as const;

export const TYPE_LABELS = {
  expense: 'Pengeluaran',
  income: 'Pendapatan',
  transfer: 'Transfer keluar',
} as const;

/** Kategori khusus → transaksi penyesuaian saldo (§6.2). */
export const ADJUSTMENT_CATEGORY = 'Edit saldo';
/** Aset/kategori semu yang kolom IDR-nya berisi GRAM emas (§15.1). */
export const GOLD_GRAM_NAME = 'Emas Per Gram';
/** Nama aset emas (Rupiah) bawaan bila belum ada aset bertipe emas. */
export const GOLD_ASSET_NAME = 'Emas';

/** Catatan lot koreksi saldo gram — dikenali lagi saat impor ulang (§15.1). */
export const GOLD_CORRECTION_NOTE = 'Koreksi saldo gram';
/** Kategori baris gram "beli" seperti di file asal. */
export const GOLD_BUY_CATEGORY = 'Lainnya';
/** Nilai kolom Menandai saat ekspor (dibaca lagi sebagai true). */
export const FLAG_VALUE = 'Ya';

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
