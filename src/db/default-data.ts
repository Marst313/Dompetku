/**
 * Kategori bawaan untuk "Mulai dari kosong" (Spesifikasi §6.3).
 * - `raw` memakai format Excel aplikasi Pengelola Keuangan (emoji di depan) supaya impor
 *   kemudian cocok ke kategori yang sama, bukan membuat duplikat.
 * - `icon`, `color`, `short` mengikuti Figma (frame 03 Tambah Transaksi & 06 Kategori).
 *   Kategori yang tidak ada di Figma memakai ikon tambahan bergaya sama
 *   dan warna dari palet Figma.
 * - Urutan = urutan tile di Figma; kategori baru disisipkan sebelum "Lainnya".
 */
import type { IconName } from '@/components/Icon';
import type { CategoryColor } from '@/theme/tokens';

export type DefaultCategory = {
  raw: string;
  short?: string;
  icon: IconName;
  color: CategoryColor;
  subcategories: string[];
};

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = [
  { raw: '🍜 Makanan', icon: 'food', color: 'orange', subcategories: ['Makan', 'Buah Telur Jus', 'Minuman'] }, // urutan chip = Figma
  {
    raw: '🚖 Transportasi',
    short: 'Transport',
    icon: 'transport',
    color: 'blue',
    subcategories: ['Kereta', 'Bensin', 'Parkir', 'Service Motor', 'Gojek/Grab'],
  },
  {
    raw: '👬🏻 Kehidupan sosial',
    short: 'Sosial',
    icon: 'social',
    color: 'purple',
    subcategories: ['Hobi', 'Teman', 'Keluarga'],
  },
  {
    raw: '🌛 Kebutuhan Bulanan',
    short: 'Bulanan',
    icon: 'monthly',
    color: 'teal',
    subcategories: ['Internet', 'Pulsa', 'Listrik', 'Air', 'Sewa', 'Cicilan'],
  },
  { raw: '♥️ Sedekah', icon: 'charity', color: 'pink', subcategories: [] },
  { raw: '🧘🏼 Kesehatan', icon: 'health', color: 'green', subcategories: ['Obat', 'Dokter', 'Asuransi'] },
  { raw: '🧥 Pakaian', icon: 'clothes', color: 'brown', subcategories: ['Laundry', 'Baju'] },
  // Tidak ada di Figma ↓
  { raw: '💄 Skincare', icon: 'skincare', color: 'purple', subcategories: [] },
  { raw: '💻 Pendukung Kerja', short: 'Kerja', icon: 'work', color: 'blue', subcategories: [] },
  { raw: '🖼 Improvement', short: 'Improve', icon: 'learning', color: 'teal', subcategories: ['Buku', 'Course', 'Gym'] },
  // Selalu terakhir
  { raw: 'Lainnya', icon: 'other', color: 'slate', subcategories: [] },
];

export const DEFAULT_INCOME_CATEGORIES: DefaultCategory[] = [
  { raw: '💰 Gaji', icon: 'salary', color: 'green', subcategories: [] },
  { raw: '🏅 Bonus', icon: 'bonus', color: 'orange', subcategories: [] },
  { raw: '🎁 Hadiah', icon: 'gift', color: 'pink', subcategories: [] },
];

/** Aset awal agar transaksi bisa langsung dicatat. Aset lain ditambah di layar Aset / lewat impor. */
export const DEFAULT_ASSETS = [{ name: 'Tunai', type: 'cash' as const }];
