/** Pilihan ikon & warna untuk kategori buatan pengguna (Kelola kategori). */
import type { IconName } from '@/components/Icon';
import type { CategoryColor } from '@/theme/tokens';

/** Ikon garis Figma dulu (06/03), lalu ikon tambahan bergaya sama. */
export const CATEGORY_ICONS: IconName[] = [
  'food',
  'transport',
  'social',
  'monthly',
  'charity',
  'health',
  'clothes',
  'skincare',
  'work',
  'learning',
  'shopping',
  'coffee',
  'house',
  'bill',
  'entertainment',
  'travel',
  'pet',
  'invest',
  'salary',
  'bonus',
  'gift',
  'other',
];

/** 8 warna kategori Figma (variabel `category/*`). */
export const CATEGORY_COLORS: CategoryColor[] = ['orange', 'blue', 'purple', 'teal', 'pink', 'green', 'brown', 'slate'];

export const COLOR_NAMES: Record<CategoryColor, string> = {
  orange: 'Oranye',
  blue: 'Biru',
  purple: 'Ungu',
  teal: 'Hijau toska',
  pink: 'Merah muda',
  green: 'Hijau',
  brown: 'Cokelat',
  slate: 'Abu-abu',
};
