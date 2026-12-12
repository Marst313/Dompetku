/**
 * Batas isian & berkas yang dipakai bersama oleh validasi (repository/service), impor, dan `maxLength` di UI.
 * Satu sumber agar batas di layar selalu sama dengan batas yang diperiksa saat menyimpan.
 */

/** Nama aset, kategori, sub kategori. */
export const MAX_NAME = 40;
/** Label tile kategori. */
export const MAX_SHORT = 12;
/** Catatan transaksi. */
export const MAX_NOTE = 200;
/** Nominal maksimal yang diterima saat menyimpan (rupiah, bilangan bulat). */
export const MAX_AMOUNT = 999_999_999_999_999;
/** Nominal maksimal yang bisa diketik di field Rupiah form (Kelola aset, emas). */
export const MAX_INPUT_AMOUNT = 999_999_999_999;
/** Berat emas maksimal (miligram) = 100 kg. */
export const MAX_MILLIGRAMS = 100_000_000;

/** Batas baris impor/pulihkan Excel (§8.6). */
export const MAX_IMPORT_ROWS = 20_000;
/** Ukuran file Excel untuk impor (20.000 baris ≈ beberapa MB). */
export const MAX_IMPORT_BYTES = 15 * 1024 * 1024;
/** Ukuran berkas backup `.db` / `.xlsx` yang bisa dipulihkan. */
export const MAX_RESTORE_BYTES = 50 * 1024 * 1024;

export const formatMegabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;
